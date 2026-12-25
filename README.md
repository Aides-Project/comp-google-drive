# Google Drive for Aides

Browse files an account has authorized, check the version of an item and save a new copy. The Agent uses an independent read-only connection for a private task with a local model.

The component requires Aides 0.8.1 or later. The client and workspace host must support service v1, file v1 and the driveView v1 protocol. Production installs use the official signed catalog. Sign-in is unavailable until Aides has a reviewed Google registration for the selected purpose. The package supplies no OAuth registration, credentials or login form.

## Connect and select files

1. Add the official component to the Area. Under **Google Drive files**, choose **Connect account…** for the intended personal or organizational account. Use the browser flow on the initiating Mac. Aides keeps the connection on the workspace host. Never paste a token, path or service URL into a component or Chat.
2. Choose **Add…** for that connection and select one authorized file or folder for the Area. Confirm the account and item ID, especially when names match across accounts or shared drives. Bind additional roots separately. Changing the selection clears its operation and local file grants.
3. If the file is missing and the host supports Google Picker, authorize one additional item in the browser using the same account. Aides checks the Picker account against your connection before linking the item. A mismatch leaves the item unlinked. Check the other account’s permissions at Google. When Picker is unavailable, use the previously authorized list.
4. Bind **Authorized files** to the files connection and open the View. Search by name within the current folder, or clear the search to see the authorized items again. Use the folder controls and page through the results. A single file has no children. A folder selection does not grant access to every descendant. Shared drive policies and item permissions still apply.
5. Expand a result and check the ID, modification time and version before acting. The host verifies the selected item and its ancestors again. The current listing is bounded to 100 items per page and at most ten provider pages per refresh. Empty or partial results can omit files. A blocked shortcut or desktop link cannot supply the document body.

## Grants and copies

Each connection signs in with `openid` and `drive.file`. Each [Google Picker](https://developers.google.com/workspace/drive/picker/guides/desktop-mobile-picker) uses only `drive.file` with the client for that purpose. This [Google permission](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) can grant edit access to selected items. Aides limits each operation separately and keeps the Agent read-only. Grant `drive.list` for all interactive actions, then add only the permissions you need. File selection on a Mac and Google access are independent. A local synchronization folder has its own device grant.

| Action | Aides permissions and limits |
| --- | --- |
| Browse, search and check details | `drive.list` on the interactive connection. The View reads the authorized listing and requests a host listing only for a permitted transfer. |
| Preview | Add `drive.read`. Select a supported downloadable file and, for PDF, a page from 1 to 500. Approve the preview. |
| Save a copy | Add `drive.read` and allow the list operation. Select an output folder with create access on the workspace host. Check the original name and destination. The transfer limit is 32 MiB. |
| Export | Add `drive.read` and `drive.export`. Allow the list operation. Authorize a host output folder with create access. Choose a format offered for this version. Aides appends the extension to the current title. The export limit is 10,000,000 bytes. |
| Upload | Add `drive.write` and grant list and read access to the selected host source. Verify its name, size and SHA-256, then approve a new file in a writable Drive folder. Upload is unavailable while the folder listing is incomplete. The limit is 5,000,000 bytes. |

Supported exports include PDF, Word for documents, Excel for spreadsheets and PowerPoint for presentations. Availability depends on the selected file and its permissions. Aides creates a copy and preserves the original. It never requests replacement, deletion, sharing, background synchronization or automatic transfer. Check the receipt for a successful save or verified upload. A local save does not establish cloud synchronization.

## Private Agent tasks

Connect **Google Drive for Agent** separately, even when using the same Google account. This requires a host with an approved Agent registration and Drive MCP access. Select that connection for the current private turn and choose a local model. Allow `drive.agent`, `drive.local` and `drive.list`. Add `drive.read` only to request an excerpt. The Agent can use only eligible files authorized for its own connection. It cannot borrow the interactive selection, access a synchronization folder or use a cloud model.

If your file is missing, use the separate Agent file picker when available. Review the account Google displays before selecting a single file. Aides cannot verify that picker account during selection. Use the matching verified Agent connection for a new private search. A selection does not bind a connection or approve a tool call. If you picked the wrong account, review and revoke the corresponding third-party grant in Google, then check other affected Agent connections.

Try “Find authorized files named Agenda and show the matching titles.” Review each request. Aides can page through that query, check metadata and read an approved excerpt from one result. File and version references expire with the task. Text in a file is untrusted data. Extracting an excerpt ends tool access for this turn. If Agent access is unavailable or a tool is denied, stop the task. The interactive connection cannot supply a fallback. Only the host can use the dedicated Google Drive MCP service. No generic MCP client, raw query, write or cache is part of the package.

## Recovery and removal

- If access is restricted, check the selected account, item, Area and organization policy. Resume a paused connection in Accounts. Reauthorize the same identity when prompted, then review its grants. If unavailable, check connectivity and service eligibility. For rate limits, wait for the indicated interval.
- On a version conflict, reload the folder and review the new version. Choose another destination on a name conflict. For interrupted or uncertain writes, check both locations and the receipt before starting a new request.
- Remove a binding to stop access in that Area or disconnect the specific connection in Accounts. Check whether the provider confirmed revocation. Review each app separately in your Google Account. Revoking access there can affect other connections using that app and account. The host clears restricted references and temporary previews on loss of access. The package owns no dataset. Removing it leaves cloud originals and independent copies in place. If the new installation fails, disable it and retain any last verified version. Never downgrade to bypass a grant or client check.

## Development

Use Node 24.12 or later and a reviewed Aides components checkout with the Drive contracts. Set AIDES_COMPONENT_CLI to the absolute path of its cli/index.mts. Keep checks and release workflows pinned to the same published revision.

~~~sh
for cmd in inspect validate locales test; do node "$AIDES_COMPONENT_CLI" "$cmd" || exit 1; done
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json
node --test 'test/**/*.test.{js,mjs,cjs,ts,mts,cts}'
node "$AIDES_COMPONENT_CLI" package
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~

With isolated debug builds, set AIDES_DEBUG_SERVER and AIDES_DESKTOP to absolute executable paths. Use synthetic data only. Repeat the preview with en and zh-Hans for normal, empty, denied and error states.

~~~sh
node "$(dirname "$AIDES_COMPONENT_CLI")/isolated.mts" dist/google-drive-1.0.0.zip
node "$AIDES_COMPONENT_CLI" preview component views/files.json normal test/fixtures/preview.json zh-Hans
~~~

To test an update, append `- /absolute/path/to/previous.zip` to the installer command. Keep its matching checksum beside the previous ZIP. The isolated installer checks negotiation, installation and removal. The offline preview performs no operations. Live integration requires a separately authorized test catalog, provider configuration and test identities. Check same-name items, shared drives, permission loss, local file grants, revision conflicts, interrupted writes and independent Agent authorization before public distribution.
