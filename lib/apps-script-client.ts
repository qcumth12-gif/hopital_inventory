/** Production requests require signed payload, timestamp, and nonce. */
export async function sendSerializedStockWrite(): Promise<never> { throw new Error("Apps Script write service is not configured in mock mode"); }
