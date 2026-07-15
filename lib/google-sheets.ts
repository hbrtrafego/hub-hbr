import { google } from 'googleapis'

function getAuth() {
  const b64 = process.env.GOOGLE_SERVICE_ACCOUNT_B64!
  const json = JSON.parse(Buffer.from(b64, 'base64').toString('utf-8'))

  return new google.auth.GoogleAuth({
    credentials: json,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  })
}

export async function appendRowToSheet(
  spreadsheetId: string,
  sheetName: string,
  values: string[]
): Promise<void> {
  const auth = getAuth()
  const sheets = google.sheets({ version: 'v4', auth })

  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `${sheetName}!A:V`,
    valueInputOption: 'USER_ENTERED',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [values] },
  })
}
