// DynamoDB access for the assignments table. Partition key: `email` (lowercase).
import "server-only";
import { ConditionalCheckFailedException, DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, UpdateCommand, paginateScan } from "@aws-sdk/lib-dynamodb";
import { unmarshall } from "@aws-sdk/util-dynamodb";

export interface AssignmentRow {
  email: string;
  name: string;
  recipientName: string;
  recipientEmail: string;
  /** The RECIPIENT's wishes (0 to 3), copied onto the giver's row. Optional:
   *  older rows don't have it. Read through shapeWishes(), never directly. */
  recipientWishes?: unknown;
  hasRevealed: boolean;
  pickedIndex?: number;
  revealedAt?: string;
}

let client: DynamoDBDocumentClient | undefined;

function table(): { db: DynamoDBDocumentClient; TableName: string } {
  const TableName = process.env.SANTA_TABLE_NAME;
  const region = process.env.SANTA_AWS_REGION;
  if (!TableName || !region) throw new Error("SANTA_TABLE_NAME and SANTA_AWS_REGION must be set");
  // Credentials come from the default provider chain: the Amplify compute
  // role in production, your local AWS profile/SSO in development.
  client ??= DynamoDBDocumentClient.from(
    new DynamoDBClient({
      region,
      // DEV ONLY: point at a local emulator (e.g. DynamoDB Local). Ignored in production builds.
      ...(process.env.NODE_ENV === "development" && process.env.SANTA_DYNAMODB_ENDPOINT
        ? { endpoint: process.env.SANTA_DYNAMODB_ENDPOINT }
        : {}),
    }),
  );
  return { db: client, TableName };
}

export async function getRow(email: string): Promise<AssignmentRow | null> {
  const { db, TableName } = table();
  const { Item } = await db.send(new GetCommand({ TableName, Key: { email }, ConsistentRead: true }));
  return (Item as AssignmentRow | undefined) ?? null;
}

/**
 * Records a pick. "First pick wins" is enforced by DynamoDB: the write only
 * happens if the row exists and has no `revealedAt` yet. Otherwise the row is
 * returned unchanged (the already-recorded pick), or null if there's no row.
 */
export async function recordPick(email: string, pickedIndex: number): Promise<AssignmentRow | null> {
  const { db, TableName } = table();
  try {
    const { Attributes } = await db.send(
      new UpdateCommand({
        TableName,
        Key: { email },
        UpdateExpression: "SET hasRevealed = :true, pickedIndex = :index, revealedAt = :now",
        // attribute_exists(email) stops UpdateItem from creating rows for people not on the list.
        ConditionExpression: "attribute_exists(email) AND attribute_not_exists(revealedAt)",
        ExpressionAttributeValues: { ":true": true, ":index": pickedIndex, ":now": new Date().toISOString() },
        ReturnValues: "ALL_NEW",
        ReturnValuesOnConditionCheckFailure: "ALL_OLD",
      }),
    );
    return (Attributes as AssignmentRow | undefined) ?? null;
  } catch (err) {
    if (!(err instanceof ConditionalCheckFailedException)) throw err;
    // Already revealed (or not on the list): return what's stored.
    // `err.Item` (raw AttributeValues) is absent if the row doesn't exist, or on
    // emulators without ReturnValuesOnConditionCheckFailure; re-read in that case.
    return err.Item ? (unmarshall(err.Item) as AssignmentRow) : await getRow(email);
  }
}

export async function scanAll(): Promise<AssignmentRow[]> {
  const { db, TableName } = table();
  const rows: AssignmentRow[] = [];
  for await (const page of paginateScan({ client: db }, { TableName, ConsistentRead: true })) {
    rows.push(...((page.Items ?? []) as AssignmentRow[]));
  }
  return rows;
}

