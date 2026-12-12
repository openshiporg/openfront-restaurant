const DEVELOPMENT_DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/openfront_restaurant";

function requiredProductionEnv(name: string, value: string | undefined) {
  if (process.env.NODE_ENV === "production" && !value?.trim()) {
    throw new Error(`${name} is required in production`);
  }
  return value?.trim();
}

export function getRuntimeConfig() {
  const production = process.env.NODE_ENV === "production";
  const databaseURL = requiredProductionEnv("DATABASE_URL", process.env.DATABASE_URL) || DEVELOPMENT_DATABASE_URL;
  // Always required (also signs MCP OAuth tokens and consent tickets): no built-in fallback.
  const sessionSecret = process.env.SESSION_SECRET?.trim() || "";
  if (!sessionSecret) {
    throw new Error("SESSION_SECRET is required");
  }

  if (sessionSecret.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters long");
  }
  if (!databaseURL.startsWith("postgresql://") && !databaseURL.startsWith("postgres://")) {
    throw new Error("DATABASE_URL must use PostgreSQL for this deployment");
  }

  const storage = {
    bucketName: requiredProductionEnv("S3_BUCKET_NAME", process.env.S3_BUCKET_NAME) || "keystone-test",
    region: requiredProductionEnv("S3_REGION", process.env.S3_REGION) || "ap-southeast-2",
    accessKeyId: requiredProductionEnv("S3_ACCESS_KEY_ID", process.env.S3_ACCESS_KEY_ID) || "keystone",
    secretAccessKey: requiredProductionEnv("S3_SECRET_ACCESS_KEY", process.env.S3_SECRET_ACCESS_KEY) || "keystone",
    endpoint: requiredProductionEnv("S3_ENDPOINT", process.env.S3_ENDPOINT) || "https://sfo3.digitaloceanspaces.com",
  };

  return { databaseURL, sessionSecret, storage };
}
