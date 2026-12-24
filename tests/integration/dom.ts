/** Puts a browser-like DOM in place. Loaded before every test file by bunfig.toml. */
import { GlobalRegistrator } from '@happy-dom/global-registrator'

GlobalRegistrator.register({ url: 'http://localhost/', width: 1280, height: 900 })
