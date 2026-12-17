import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'

type Errors<T> = Partial<Record<keyof T, string>>
type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

/** Form state with validation on submit. After a failed submit, errors update while the user corrects them. */
export function useForm<T extends object>(initial: T, validate: (values: T) => Errors<T>, onValid: (values: T) => void) {
  const [values, setValues] = useState(initial)
  const [tried, setTried] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const errors: Errors<T> = tried ? validate(values) : {}

  const set = (patch: Partial<T>) => setValues((v) => ({ ...v, ...patch }))

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    setTried(true)
    const found = validate(values)
    const names = Object.keys(found)
    if (!names.length) return onValid(values)
    // Focus the first problem in reading order.
    const first = [...(form.current?.elements ?? [])].find((el) => names.some((n) => (el as Control).name.split('.')[0] === n))
    ;(first as Control | undefined)?.focus()
  }

  /** Props for a text-like control. Numbers stay numbers. */
  const bind = <K extends keyof T & string>(name: K) => ({
    name,
    value: values[name] as string | number,
    onChange: (event: ChangeEvent<Control>) =>
      set({ [name]: typeof initial[name] === 'number' ? Number(event.target.value) : event.target.value } as Partial<T>),
  })

  return { values, set, errors, bind, formProps: { ref: form, onSubmit, noValidate: true } }
}
