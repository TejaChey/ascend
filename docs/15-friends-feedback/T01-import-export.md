# T01: Import and export work on the phone

**Model:** Haiku. **Depends on:** T00. **Parallel OK** with T02 (different files).
**Touches:** `MainActivity.kt`, `SetupBridge.kt`, `index.html` (`exportData`, `importData`, their buttons only).

## Why it's broken

Both buttons live in Settings → "Your data" (search `sExp` and `sImp` in `index.html`).

- **Export** builds a `Blob` and clicks an `<a download>` link. Android's WebView has no
  `DownloadListener` set, so the click does nothing.
- **Import** is an `<input type="file">`. A WebView only shows a file picker if its `WebChromeClient`
  overrides `onShowFileChooser`. `MainActivity` doesn't, so nothing opens.

In a desktop browser both still work. Keep that path.

## Steps

### A. Export: let the phone save the file

1. In `SetupBridge.kt` add:
   ```kotlin
   /** Export: the page hands over the backup JSON; the system "Save to" screen lets the user pick where. */
   @JavascriptInterface fun saveBackup(json: String, fileName: String) = activity.runOnUiThread {
       pendingBackup = json
       activity.startActivityForResult(Intent(Intent.ACTION_CREATE_DOCUMENT)
           .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json")
           .putExtra(Intent.EXTRA_TITLE, fileName), REQ_SAVE_BACKUP)
   }
   ```
   Keep `pendingBackup` as a `@Volatile var` in a companion object, with `REQ_SAVE_BACKUP = 41`.
2. In `MainActivity.kt` override `onActivityResult`. For `REQ_SAVE_BACKUP` with `RESULT_OK`, write
   `pendingBackup` to `data.data` with `contentResolver.openOutputStream(uri)?.use { it.write(...) }`,
   clear it, then tell the page:
   `web?.evaluateJavascript("window.backupSaved && window.backupSaved(true)", null)`.
   On cancel or error call `window.backupSaved(false)`.
3. In `index.html`, in `exportData()`: build the same JSON as now. Then
   `if (window.Setup?.saveBackup) { Setup.saveBackup(json, "ascend-backup-YYYY-MM-DD.json"); return; }`
   and fall through to the existing Blob download for browsers.
4. Add `window.backupSaved = ok => { sMsg = ok ? "[Backup saved.]" : "[Backup not saved.]"; fx(ok ? "check" : "click"); if (cur === "settings") rerender(); };`
   next to `exportData`.

### B. Import: give the WebView a file picker

5. In `MainActivity.kt`, in the existing `webChromeClient = object : WebChromeClient() { ... }`, add:
   ```kotlin
   override fun onShowFileChooser(view: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
       fileCallback?.onReceiveValue(null)
       fileCallback = cb
       return runCatching { startActivityForResult(p.createIntent(), REQ_PICK_FILE); true }
           .getOrElse { fileCallback = null; false }
   }
   ```
   with `private var fileCallback: ValueCallback<Array<Uri>>? = null` and `REQ_PICK_FILE = 42`.
6. In `onActivityResult` for `REQ_PICK_FILE`:
   `fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data)); fileCallback = null`.
   Always call `onReceiveValue` (with null on cancel), or the input stops working until restart.
7. `importData(file)` already reads `file.text()` and validates. Don't change its logic. Only check that
   after a successful import it shows `[Imported. Reloading…]` and reloads, as it does now.

## Done when

- Checks 11–13 from the README pass.
- On the phone (owner does this): Settings → Export opens the "Save to" screen, the file appears in
  Downloads/Files, and opening it shows JSON with `"app": "cheyme"`. Settings → Import opens a file
  picker, picking that file shows "[Imported. Reloading…]", and the data is still there after reload.
  Cancelling either one leaves the app working, and pressing the button again works.
- In a desktop browser both buttons still work as before.
- The exported file never contains the AI key (the existing `delete data[k].key` line stays).

## Don't

- Don't add storage permissions. `ACTION_CREATE_DOCUMENT` and the picker need none.
- Don't change the backup format or the `cheyme.` key filter.
