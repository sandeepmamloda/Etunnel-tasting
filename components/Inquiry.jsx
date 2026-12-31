'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from './Button'
import styles from './Inquiry.module.css'

const TO = 'sales@etunnel.net'
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const check = ({ title, email, message }) => ({
  ...(!title.trim() && { title: 'Enter a title for your inquiry.' }),
  ...(!EMAIL.test(email.trim()) && { email: 'Enter a full email address, such as name@company.com.' }),
  ...(!message.trim() && { message: 'Write what you want to secure.' }),
})

/** The website has no server for inquiries yet: the form writes the email, and the visitor sends it from their own
 *  email program. To send it from here, replace the two lines with mailto in submit(). */
export function Inquiry() {
  const [errors, setErrors] = useState({})
  const [mail, setMail] = useState(null) // address of the finished email
  const done = useRef(null)
  useEffect(() => done.current?.focus(), [mail])

  function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    const wrong = check(values)
    setErrors(wrong)
    const [first] = Object.keys(wrong)
    if (first) return form.elements[first].focus()
    const href = `mailto:${TO}?subject=${encodeURIComponent(values.title.trim())}&body=${encodeURIComponent(`${values.message.trim()}\n\nReply to: ${values.email.trim()}`.replace(/\r?\n/g, '\r\n'))}`
    setMail(href)
    location.href = href
  }

  const field = (name, label, placeholder, more = {}) => {
    const Tag = more.rows ? 'textarea' : 'input'
    const error = errors[name]
    return (
      <div className={styles.field}>
        <label htmlFor={name}>{label}</label>
        <Tag id={name} name={name} placeholder={placeholder} aria-invalid={!!error} aria-describedby={error ? `${name}-error` : undefined} onChange={() => error && setErrors(({ [name]: _, ...rest }) => rest)} {...more} />
        {error && <p id={`${name}-error`} className={styles.error}>{error}</p>}
      </div>
    )
  }

  return (
    <section className={styles.section}>
      <div className={styles.words}>
        <h1>Tell us what you want to protect</h1>
        <p>Fill out the form and our team will contact you by email.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/photos/mail.webp" alt="" width="1200" height="800" />
      </div>
      <form className={styles.card} onSubmit={submit} noValidate hidden={!!mail}>
        {field('title', 'Inquiry title', 'For example: PC logon for 200 employees')}
        {field('email', 'Email address', 'name@company.com', { type: 'email', autoComplete: 'email' })}
        {field('message', 'Message', 'What do you want to secure, and how many people use it?', { rows: 6 })}
        <button className={styles.send} type="submit">Write the email</button>
        <p className={styles.note}>Your email program opens with the finished message. You send it from there.</p>
      </form>
      {mail && (
        <div className={styles.card} ref={done} tabIndex={-1} role="status">
          <h2>Now send the email</h2>
          <p>Your message is ready in your email program. It reaches us once you press send there.</p>
          <p>
            Nothing opened? Write to <a href={`mailto:${TO}`}>{TO}</a> or use the <a href="https://etunnel.net/en/customer-inquiry/">form on etunnel.net</a>.
          </p>
          <Button solid href={mail}>Open the email again</Button>
          <button className={styles.back} type="button" onClick={() => setMail(null)}>Change the message</button>
        </div>
      )}
    </section>
  )
}
