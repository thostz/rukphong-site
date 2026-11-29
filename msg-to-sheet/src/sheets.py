"""Create a Google Sheet (in Drive) from header + rows, using a service account."""

import gspread


def create_sheet(title, headers, rows, creds_path, folder_id=None, share_email=None):
    gc = gspread.service_account(filename=creds_path)
    sh = gc.create(title, folder_id=folder_id) if folder_id else gc.create(title)

    ws = sh.sheet1
    ws.update(values=[headers] + rows, range_name="A1")
    ws.freeze(rows=1)
    ws.format("1:1", {"textFormat": {"bold": True}})

    if share_email:
        sh.share(share_email, perm_type="user", role="writer")
    return sh.url
