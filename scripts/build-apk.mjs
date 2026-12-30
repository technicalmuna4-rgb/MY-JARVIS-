#!/usr/bin/env node
/**
 * Build the Jarvis Android APK without Gradle.
 *
 *   node scripts/build-apk.mjs [--url https://your-site.vercel.app]
 *
 * Steps (all with the Android SDK shipped in the sandbox):
 *   1. write the target URL into app/src/main/assets/app_config.txt
 *   2. aapt2 compile res → link with manifest + android.jar → base.apk (R.java generated)
 *   3. javac MainActivity + R.java → classes
 *   4. d8 → classes.dex
 *   5. copy dex into the apk, zipalign, sign with apksigner (debug keystore)
 *
 * Output: android/build/Jarvis.apk  (also copied to public/downloads/Jarvis.apk)
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const SDK = process.env.ANDROID_SDK_ROOT || process.env.ANDROID_HOME || '/home/user/android-sdk'
const BT = path.join(SDK, 'build-tools', '35.0.0')
const ANDROID_JAR = path.join(SDK, 'platforms', 'android-36', 'android.jar')
const APP = path.join(ROOT, 'android', 'app', 'src', 'main')
const BUILD = path.join(ROOT, 'android', 'build')

const args = process.argv.slice(2)
const urlArg = args.indexOf('--url')
const targetUrl = urlArg >= 0 ? args[urlArg + 1] : (process.env.JARVIS_APP_URL || 'https://jarvis-ai-assistant.vercel.app/')

const tool = (name) => path.join(BT, name)
const run = (cmd, a, opts = {}) => {
  try {
    return execFileSync(cmd, a, { stdio: 'pipe', encoding: 'utf8', ...opts })
  } catch (e) {
    console.error(`\n✗ ${path.basename(cmd)} failed:\n${e.stdout || ''}\n${e.stderr || ''}`)
    throw e
  }
}

console.log('▸ Jarvis APK builder')
console.log('  SDK:', SDK)
console.log('  URL:', targetUrl)

fs.rmSync(BUILD, { recursive: true, force: true })
fs.mkdirSync(path.join(BUILD, 'res-compiled'), { recursive: true })
fs.mkdirSync(path.join(BUILD, 'gen'), { recursive: true })
fs.mkdirSync(path.join(BUILD, 'classes'), { recursive: true })
fs.mkdirSync(path.join(BUILD, 'dex'), { recursive: true })

// 1. target URL asset
fs.mkdirSync(path.join(APP, 'assets'), { recursive: true })
fs.writeFileSync(path.join(APP, 'assets', 'app_config.txt'), targetUrl + '\n')

// 2. aapt2 compile + link
run(tool('aapt2'), ['compile', '--dir', path.join(APP, 'res'), '-o', path.join(BUILD, 'res-compiled', 'res.zip')])
run(tool('aapt2'), [
  'link',
  '-o', path.join(BUILD, 'base.apk'),
  '-I', ANDROID_JAR,
  '--manifest', path.join(APP, 'AndroidManifest.xml'),
  '--java', path.join(BUILD, 'gen'),
  '-A', path.join(APP, 'assets'),
  '--min-sdk-version', '24',
  '--target-sdk-version', '34',
  path.join(BUILD, 'res-compiled', 'res.zip'),
])
console.log('  ✓ resources linked')

// 3. javac
const javaFiles = [
  ...fs.readdirSync(path.join(APP, 'java', 'ai', 'jarvis', 'app')).map((f) => path.join(APP, 'java', 'ai', 'jarvis', 'app', f)).filter((f) => f.endsWith('.java')),
  path.join(BUILD, 'gen', 'ai', 'jarvis', 'app', 'R.java'),
]
run('javac', ['-source', '8', '-target', '8', '-encoding', 'UTF-8', '-classpath', ANDROID_JAR, '-d', path.join(BUILD, 'classes'), ...javaFiles])
console.log('  ✓ classes compiled')

// 4. d8 → classes.dex
const classes = fs.readdirSync(path.join(BUILD, 'classes'), { recursive: true })
  .map((f) => path.join(BUILD, 'classes', String(f)))
  .filter((f) => f.endsWith('.class'))
run(tool('d8'), ['--lib', ANDROID_JAR, '--output', path.join(BUILD, 'dex'), ...classes])
console.log('  ✓ dex built')

// 5. add classes.dex to apk, zipalign, sign
run('zip', ['-q', '-j', path.join(BUILD, 'base.apk'), path.join(BUILD, 'dex', 'classes.dex')])
run(tool('zipalign'), ['-f', '4', path.join(BUILD, 'base.apk'), path.join(BUILD, 'aligned.apk')])

const keystore = path.join(ROOT, 'android', 'jarvis-debug.keystore')
if (!fs.existsSync(keystore)) {
  run('keytool', [
    '-genkeypair', '-keystore', keystore, '-storepass', 'jarvis123', '-keypass', 'jarvis123',
    '-alias', 'jarvis', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000',
    '-dname', 'CN=Jarvis, OU=Free, O=Jarvis, L=NA, S=NA, C=NA',
  ])
}
const outApk = path.join(BUILD, 'Jarvis.apk')
run(tool('apksigner'), [
  'sign', '--ks', keystore, '--ks-pass', 'pass:jarvis123', '--key-pass', 'pass:jarvis123',
  '--out', outApk, path.join(BUILD, 'aligned.apk'),
])
run(tool('apksigner'), ['verify', '--verbose', outApk])

// copy for in-app download
const dl = path.join(ROOT, 'public', 'downloads')
fs.mkdirSync(dl, { recursive: true })
fs.copyFileSync(outApk, path.join(dl, 'Jarvis.apk'))

const size = (fs.statSync(outApk).size / 1024).toFixed(0)
console.log(`\n✓ APK ready: ${outApk} (${size} KB)`)
console.log(`  copied to: public/downloads/Jarvis.apk`)
