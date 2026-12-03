/** Integration boundary. Mock delivery intentionally does not access Google Sheets. */
export async function getSheetsClient(): Promise<never> { throw new Error("Google Sheets integration is not configured in mock mode"); }
