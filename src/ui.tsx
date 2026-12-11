import { LuEllipsis, LuInfo, LuMinus, LuPlus } from 'react-icons/lu'
import {
  useId,
  ViewTransition,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from 'react'
import { useTranslation } from 'react-i18next'
import { AlertDialog } from '@base-ui/react/alert-dialog'
import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { Popover } from '@base-ui/react/popover'
import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'

export const cx = (...names: (string | false | undefined)[]) =>
  names.filter(Boolean).join(' ')

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'
type Size = 'sm' | 'md' | 'lg'

export const buttonClass = (
  variant: Variant = 'secondary',
  size: Size = 'md',
) => `btn btn-${variant} btn-${size}`

export function Button({
  variant,
  size,
  className,
  ...props
}: ComponentProps<'button'> & { variant?: Variant; size?: Size }) {
  return (
    <button
      type="button"
      className={cx(buttonClass(variant, size), className)}
      {...props}
    />
  )
}

export interface RadioOption<T extends string> {
  value: T
  icon?: ReactNode
  label: ReactNode
  meta?: ReactNode
  extra?: ReactNode
  // Spans the whole row of cards.
  wide?: boolean
  // A picture behind the card, with the text over it.
  image?: string
  className?: string
}

// One choice from a list: rows inside a panel or a grid of cards. The picked option shows an orange dot.
export function RadioList<T extends string>({
  label,
  value,
  options,
  onChange,
  layout = 'list',
  wide,
}: {
  label: string
  value: T | null
  options: RadioOption<T>[]
  onChange: (value: T) => void
  layout?: 'list' | 'cards'
  // Cards one per row, for long text.
  wide?: boolean
}) {
  const name = useId()
  return (
    <div
      className={`radios radios-${layout}${wide ? ' radios-wide' : ''}`}
      role="radiogroup"
      aria-label={label}
    >
      {/* Each card animates in, out and to its new place in a transition. */}
      {options.map((option) => (
        <ViewTransition key={option.value}>
          <label
            className={cx(
              'radio',
              option.wide && 'radio-wide',
              option.image && 'radio-image',
              option.className,
            )}
            style={
              option.image
                ? { backgroundImage: `url(${option.image})` }
                : undefined
            }
          >
            <input
              type="radio"
              name={name}
              // Name the radio by its label only, not by controls in extra.
              aria-labelledby={`${name}-${option.value}`}
              {...(option.meta
                ? { 'aria-describedby': `${name}-${option.value}-meta` }
                : {})}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span className="radio-dot" aria-hidden="true" />
            {option.icon}
            <span className="radio-text">
              <span className="radio-label" id={`${name}-${option.value}`}>
                {option.label}
              </span>
              {option.meta ? (
                <span
                  className="radio-meta"
                  id={`${name}-${option.value}-meta`}
                >
                  {option.meta}
                </span>
              ) : null}
            </span>
            {option.extra}
          </label>
        </ViewTransition>
      ))}
    </div>
  )
}

export function Slider({
  label,
  value,
  min,
  max,
  onChange,
  picks,
  onPick = onChange,
  format = String,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  // Common values as buttons under the slider.
  picks?: number[]
  // Called by the pick buttons. Defaults to onChange.
  onPick?: (value: number) => void
  // The text of a pick button.
  format?: (value: number) => string
}) {
  const { t } = useTranslation()
  const slider = (
    <input
      className="slider"
      type="range"
      aria-label={label}
      min={min}
      max={max}
      value={value}
      style={{
        backgroundSize: `${((value - min) / (max - min)) * 100}% 100%`,
      }}
      onChange={(e) => onChange(e.currentTarget.valueAsNumber)}
    />
  )
  if (!picks) return slider
  return (
    <>
      {slider}
      <div
        className="slider-picks"
        role="group"
        aria-label={t('common.picks', { label })}
      >
        {picks.map((pick) => (
          <button
            key={pick}
            type="button"
            className="slider-pick"
            aria-pressed={pick === value}
            onClick={() => onPick(pick)}
          >
            {format(pick)}
          </button>
        ))}
      </div>
    </>
  )
}

export function Stepper({
  label,
  value,
  values,
  format,
  onChange,
}: {
  label: string
  value: number
  values: number[]
  format: (value: number) => string
  onChange: (value: number) => void
}) {
  const { t } = useTranslation()
  const index = values.indexOf(value)
  const step = (by: number) => {
    const next = values[index + by]
    if (next !== undefined) onChange(next)
  }
  return (
    <div className="stepper" role="group" aria-label={label}>
      <Button
        className="btn-round"
        aria-label={t('common.less', { label: label.toLowerCase() })}
        disabled={index <= 0}
        onClick={() => step(-1)}
      >
        <LuMinus />
      </Button>
      <output aria-live="polite">{format(value)}</output>
      <Button
        className="btn-round"
        aria-label={t('common.more', { label: label.toLowerCase() })}
        disabled={index < 0 || index >= values.length - 1}
        onClick={() => step(1)}
      >
        <LuPlus />
      </Button>
    </div>
  )
}

export function Switch({
  label,
  checked,
  onChange,
  inLabel,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  // Inside a label of its own, which then toggles it.
  inLabel?: boolean
}) {
  const Root = inLabel ? 'span' : 'label'
  return (
    <Root className="switch">
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        checked={checked}
        onChange={(e) => onChange(e.currentTarget.checked)}
      />
      <span aria-hidden="true" />
    </Root>
  )
}

export function Section({
  title,
  aside,
  children,
}: {
  title: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="section">
      <div className="section-head">
        <h2>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

export function Field({
  label,
  hint,
  value,
  aside,
  inline,
  children,
}: {
  label?: ReactNode
  hint?: string
  value?: ReactNode
  aside?: ReactNode
  inline?: boolean
  children: ReactNode
}) {
  return (
    <div className={inline ? 'field field-inline' : 'field'}>
      {label ? (
        <div className="label">
          <span>
            {label}
            {hint ? <small>{hint}</small> : null}
          </span>
          {value === undefined ? null : (
            <span className="field-value">{value}</span>
          )}
          {aside}
        </div>
      ) : null}
      {children}
    </div>
  )
}

// A label for mouse and keyboard users only; the trigger keeps its own
// aria-label, and touch never shows it.
// A ⋯ button that opens a short list of options with rows alike: a switch
// (MenuSwitch) or an action (MenuButton).
export function OptionsMenu({
  label,
  tooltip,
  small,
  open,
  onOpenChange,
  children,
}: {
  // The button's name; with tooltip, also shown on hover.
  label: string
  tooltip?: boolean
  small?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children: ReactNode
}) {
  const trigger = (
    <Popover.Trigger
      className={`${buttonClass('ghost', small ? 'sm' : 'md')} btn-icon`}
      aria-label={label}
    >
      <LuEllipsis />
    </Popover.Trigger>
  )
  return (
    <Popover.Root
      {...(open === undefined ? {} : { open })}
      {...(onOpenChange ? { onOpenChange } : {})}
    >
      {tooltip ? <Tooltip label={label}>{trigger}</Tooltip> : trigger}
      <Popover.Portal>
        <Popover.Positioner
          className="popover-positioner"
          side="bottom"
          align="end"
          sideOffset={8}
        >
          <Popover.Popup className="panel popover menu options-menu">
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

// An option with a switch; the whole row toggles it.
export function MenuSwitch({
  icon,
  label,
  checked,
  onChange,
}: {
  icon: ReactNode
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="menu-item">
      {icon}
      <span className="menu-item-text">{label}</span>
      <Switch inLabel label={label} checked={checked} onChange={onChange} />
    </label>
  )
}

export function MenuButton({
  icon,
  danger,
  children,
  ...props
}: ComponentProps<'button'> & { icon: ReactNode; danger?: boolean }) {
  return (
    <button
      type="button"
      className={cx('menu-item', danger && 'menu-item-danger')}
      {...props}
    >
      {icon}
      <span className="menu-item-text">{children}</span>
    </button>
  )
}

// An option that opens a page in a new tab.
export function MenuLink({
  icon,
  children,
  ...props
}: ComponentProps<'a'> & { icon: ReactNode }) {
  return (
    <a className="menu-item" target="_blank" rel="noreferrer" {...props}>
      {icon}
      <span className="menu-item-text">{children}</span>
    </a>
  )
}

export function Tooltip({
  label,
  children,
}: {
  label: string
  children: ReactElement
}) {
  return (
    <BaseTooltip.Root>
      <BaseTooltip.Trigger render={children} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner className="popover-positioner" sideOffset={6}>
          <BaseTooltip.Popup className="tooltip">{label}</BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  )
}

// Help text behind an info button. A popover, not a tooltip, so touch
// and screen readers reach it too.
export function Infotip({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        className={`${buttonClass('ghost', 'sm')} btn-icon`}
        aria-label={label}
      >
        <LuInfo />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          className="popover-positioner"
          side="bottom"
          align="end"
          sideOffset={8}
        >
          <Popover.Popup className="panel popover infotip">
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

export function Confirm({
  open,
  title,
  description,
  action,
  cancel,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  description: string
  action: string
  cancel?: string
  onConfirm: () => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop
          className="backdrop backdrop-dialog"
          forceRender
        />
        <AlertDialog.Popup className="dialog panel">
          <AlertDialog.Title className="dialog-title">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className="dialog-text">
            {description}
          </AlertDialog.Description>
          <div className="dialog-actions">
            <AlertDialog.Close className={buttonClass('secondary')}>
              {cancel ?? t('common.cancel')}
            </AlertDialog.Close>
            <Button variant="danger" onClick={onConfirm}>
              {action}
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}

export function Panel({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cx('panel', className)} {...props} />
}

// One line in a list panel: optional media, a name with details, and actions.
export function Row({
  name,
  meta,
  aside,
  off,
  children,
}: {
  name?: ReactNode
  meta?: ReactNode
  aside?: ReactNode
  off?: boolean
  children?: ReactNode
}) {
  return (
    <div className={cx('row', off && 'off')}>
      {children ?? (
        <div>
          <div className="name">{name}</div>
          {meta ? <div className="meta">{meta}</div> : null}
        </div>
      )}
      {aside}
    </div>
  )
}

export function Actions({ children }: { children: ReactNode }) {
  return <div className="acts">{children}</div>
}

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cx('input', className)} {...props} />
}

export function Badge({ children }: { children: ReactNode }) {
  return <span className="badge">{children}</span>
}

export function Note({
  tone = 'muted',
  className,
  ...props
}: ComponentProps<'p'> & { tone?: 'muted' | 'error' | 'hint' }) {
  return <p className={cx(tone, className)} {...props} />
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>
}

// An empty list drawn as faded placeholder cards with a message over them.
export function SkeletonEmpty({
  title,
  children,
  action,
}: {
  title: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="skeleton-empty">
      <div className="skeleton-cards" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="skeleton-text">
        <strong>{title}</strong>
        <span>{children}</span>
        {action}
      </div>
    </div>
  )
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="backdrop backdrop-dialog" forceRender />
        <BaseDialog.Popup className="dialog panel">
          <BaseDialog.Title className="dialog-title">{title}</BaseDialog.Title>
          {description ? (
            <BaseDialog.Description className="dialog-text">
              {description}
            </BaseDialog.Description>
          ) : null}
          {children}
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  )
}
