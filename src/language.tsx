import { LuCheck, LuExternalLink, LuLanguages } from 'react-icons/lu'
import { useTranslation } from 'react-i18next'
import { Menu } from '@base-ui/react/menu'
import { languageName, LANGUAGES, resolveLanguage } from './i18n'
import { update, useData } from './store'

const LOCALES = 'https://github.com/JackCuthbert/chill/tree/main/src/locales'
const EDIT = 'https://github.com/JackCuthbert/chill/edit/main/src/locales'

// English links to the folder, whose README says how to add a language.
// GitHub's editor forks the repository and opens a pull request on save.
export const helpUrl = (code: string) =>
  code === 'en' ? LOCALES : `${EDIT}/${code}.json`

export function LanguageMenu() {
  const { t } = useTranslation()
  const { language } = useData()
  const current = resolveLanguage(language)
  return (
    <Menu.Root>
      <Menu.Trigger
        className="language-trigger"
        aria-label={t('languageMenu.label', { name: languageName(current) })}
      >
        <LuLanguages />
        <span className="language-name">{languageName(current)}</span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          className="popover-positioner"
          side="bottom"
          align="end"
          sideOffset={8}
        >
          <Menu.Popup className="panel popover language-menu">
            <Menu.RadioGroup
              value={current}
              onValueChange={(next: string) =>
                update((data) => ({ ...data, language: next }))
              }
            >
              {LANGUAGES.map((code) => (
                <Menu.RadioItem
                  key={code}
                  value={code}
                  className="language-item"
                  closeOnClick
                >
                  <Menu.RadioItemIndicator
                    className="language-check"
                    keepMounted
                  >
                    <LuCheck />
                  </Menu.RadioItemIndicator>
                  {languageName(code)}
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
            <Menu.Separator className="language-separator" />
            <Menu.LinkItem
              className="language-item"
              href={helpUrl(current)}
              target="_blank"
              rel="noreferrer"
            >
              <LuExternalLink />
              {t('languageMenu.help')}
            </Menu.LinkItem>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
