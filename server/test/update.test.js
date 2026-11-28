// The app's update routes: the version file and the APK, read from the bucket. Run: node --test test/update.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

const bucket = (files) => ({
  get: async (key) => (files[key] === undefined ? null : {
    size: files[key].length, body: new Blob([files[key]]).stream(), text: async () => files[key],
  }),
});

test('the update file is served as it was published, with no sign-in', async () => {
  const env = { APKS: bucket({ 'latest.json': '{"versionCode":12,"versionName":"0.5","apk":"Ascend-friends-0.5-12.apk","sha256":"ab","size":1,"notes":""}' }) };
  const res = await worker.fetch(new Request('https://guild.test/v1/app/update'), env);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).versionCode, 12);
});

test('no published update: a clear 404, not a crash', async () => {
  const res = await worker.fetch(new Request('https://guild.test/v1/app/update'), { APKS: bucket({}) });
  assert.equal(res.status, 404);
});

test('the APK is streamed from the bucket by its file name', async () => {
  const env = { APKS: bucket({ 'Ascend-friends-0.5-12.apk': 'APKBYTES' }) };
  const res = await worker.fetch(new Request('https://guild.test/v1/app/apk/Ascend-friends-0.5-12.apk'), env);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'application/vnd.android.package-archive');
  assert.equal(await res.text(), 'APKBYTES');
});

test('a path that is not an APK file name is refused, even if it exists', async () => {
  const env = { APKS: bucket({ 'latest.json': '{}' }) };
  assert.equal((await worker.fetch(new Request('https://guild.test/v1/app/apk/latest.json'), env)).status, 404);
  assert.equal((await worker.fetch(new Request('https://guild.test/v1/app/apk/..%2Fsecret.apk'), env)).status, 404);
});
