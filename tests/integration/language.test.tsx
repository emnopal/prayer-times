import { screen, within } from '@testing-library/preact'
import { expect, test } from 'bun:test'
import { KEY, renderApp, saved, shownTimes } from './app.tsx'

const html = document.documentElement

test('the language changes at once, is saved, and sets the reading direction', async () => {
  const user = await renderApp()
  expect([html.lang, html.dir]).toEqual(['en', 'ltr'])
  await user.click(screen.getByRole('button', { name: 'Settings' }))
  await user.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'العربية')
  // The English word stays, for anyone who picked the wrong language.
  expect(screen.getByRole('dialog', { name: 'الإعدادات' })).toBeTruthy()
  expect(screen.getByRole('combobox', { name: 'اللغة (Language)' })).toBeTruthy()
  expect([html.lang, html.dir]).toEqual(['ar', 'rtl'])
  expect(saved().language).toBe('ar')
  expect(document.title).toBe('المواقيت، Jakarta')

  await user.selectOptions(screen.getByRole('combobox', { name: 'اللغة (Language)' }), 'Bahasa Indonesia')
  expect([html.lang, html.dir]).toEqual(['id', 'ltr'])
  expect(screen.getByRole('dialog', { name: 'Pengaturan' })).toBeTruthy()
})

test('a language that the app does not have falls back to English', async () => {
  await renderApp({ settings: { language: 'xx' as never } })
  expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy()
  expect(JSON.parse(localStorage.getItem(KEY)!).language).toBe('xx')
})

test('Persian shows its names, digits and country', async () => {
  await renderApp({ settings: { language: 'fa' } })
  const today = within(await screen.findByRole('region', { name: 'امروز' }))
  await today.findByRole('timer')
  expect(today.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
    'صبح۰۴:۱۴', 'طلوع۰۵:۳۵', 'ظهر۱۱:۵۵', 'عصر۱۵:۲۱', 'مغرب۱۸:۰۹', 'عشا۱۹:۲۵',
  ])
  expect(today.getByText('۳ دی ۱۴۰۵ ه‍.ش')).toBeTruthy()
  expect(screen.getByRole('banner').textContent).toContain('اندونزی')
})

test('minutes and coordinates can be typed in Arabic digits', async () => {
  const user = await renderApp({ settings: { language: 'ar', useElevation: false } })
  await user.click(screen.getByRole('button', { name: 'الإعدادات' }))
  const fajr = screen.getByRole('textbox', { name: 'الفجر' })
  await user.clear(fajr)
  await user.type(fajr, '-٢{Tab}')
  expect(saved().adjust).toEqual({ fajr: -2 })
  await user.click(screen.getByRole('button', { name: 'إغلاق' }))

  await user.click(screen.getByRole('button', { name: 'تغيير الموقع' }))
  await user.click(screen.getByRole('button', { name: 'إدخال الإحداثيات' }))
  await user.type(screen.getByRole('textbox', { name: 'خط العرض' }), '٢١٫٤')
  await user.type(screen.getByRole('textbox', { name: 'خط الطول' }), '٣٩٫٨')
  await user.click(screen.getByRole('button', { name: 'استخدام هذا الموقع' }))
  expect(saved().customPlace).toMatchObject({ name: 'موقعي', lat: 21.4, lon: 39.8, zone: 'Asia/Riyadh' })
})

test('English stays as it was for the times', async () => {
  await renderApp({ settings: { language: 'en' } })
  await screen.findByRole('timer')
  expect(shownTimes()[0]).toBe('04:14')
})
