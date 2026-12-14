import { useState } from "react"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { AtSignIcon, MailIcon } from "@/components/icons"

import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/lib/auth"
import { Link } from "@/lib/router"

import { describeAuthError } from "./authErrors"
import { AuthField, FormAlert, PasswordField, PasswordMeter, SubmitButton } from "./fields"

// Same rules the API enforces (SPEC §2.1 users, §4.2 auth).
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const email = z
  .string()
  .trim()
  .min(1, "Enter your email.")
  .regex(EMAIL_REGEX, "That doesn't look like an email address.")

const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
})

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Usernames need at least 3 characters.")
    .max(24, "Usernames can be 24 characters at most."),
  email,
  password: z.string().min(8, "Use at least 8 characters."),
})

/**
 * @param {{ initialEmail: string, onEmailChange: (email: string) => void, onSuccess: (user) => void, onError: () => void }} props
 * The page keeps the typed email so it carries over between log in and sign up.
 */
export function LoginForm({ initialEmail, onEmailChange, onSuccess, onError }) {
  const { login } = useAuth()
  const [formError, setFormError] = useState(null)
  const [remember, setRemember] = useState(true)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    mode: "onTouched",
    defaultValues: { email: initialEmail, password: "" },
  })

  const onSubmit = async (values) => {
    setFormError(null)
    try {
      onSuccess(await login({ ...values, remember }))
    } catch (err) {
      const { field, message } = describeAuthError(err)
      if (field) setError(field, { type: "server", message }, { shouldFocus: true })
      else setFormError(message)
      onError()
    }
  }

  const emailField = register("email", { onChange: (e) => onEmailChange(e.target.value) })

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit, onError)} className="flex flex-col gap-5">
      <FormAlert message={formError} />
      <AuthField
        id="login-email"
        label="Email"
        icon={MailIcon}
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="you@school.edu"
        error={errors.email?.message}
        {...emailField}
      />
      <PasswordField
        id="login-password"
        autoComplete="current-password"
        placeholder="Your password"
        error={errors.password?.message}
        {...register("password")}
      />
      <div className="flex items-center gap-2.5">
        <Checkbox
          id="login-remember"
          checked={remember}
          onCheckedChange={(v) => setRemember(Boolean(v))}
          className="size-5 rounded-[4px] bg-secondary-background"
        />
        <Label htmlFor="login-remember" className="text-sm font-semibold">
          Keep me signed in on this device
        </Label>
      </div>
      <SubmitButton busy={isSubmitting} busyLabel="Logging in…">
        Log in
      </SubmitButton>
    </form>
  )
}

export function RegisterForm({ initialEmail, onEmailChange, onSuccess, onError }) {
  const { register: createAccount } = useAuth()
  const [formError, setFormError] = useState(null)
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    mode: "onTouched",
    defaultValues: { username: "", email: initialEmail, password: "" },
  })

  const username = useWatch({ control, name: "username" }) ?? ""
  const password = useWatch({ control, name: "password" }) ?? ""

  const onSubmit = async (values) => {
    setFormError(null)
    try {
      onSuccess(await createAccount(values))
    } catch (err) {
      const { field, message } = describeAuthError(err)
      if (field) setError(field, { type: "server", message }, { shouldFocus: true })
      else setFormError(message)
      onError()
    }
  }

  const emailField = register("email", { onChange: (e) => onEmailChange(e.target.value) })
  const emailTaken = errors.email?.type === "server"

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit, onError)} className="flex flex-col gap-5">
      <FormAlert message={formError} />
      <AuthField
        id="register-username"
        label="Username"
        icon={AtSignIcon}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={24}
        placeholder="quizwhiz"
        hint={`${username.trim().length}/24`}
        error={errors.username?.message}
        {...register("username")}
      />
      <AuthField
        id="register-email"
        label="Email"
        icon={MailIcon}
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="you@school.edu"
        error={errors.email?.message}
        note={
          emailTaken ? (
            <Link
              to="/login"
              className="text-sm font-bold underline decoration-2 underline-offset-4 hover:decoration-tomato"
            >
              Log in with this email instead
            </Link>
          ) : null
        }
        {...emailField}
      />
      <PasswordField
        id="register-password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        error={errors.password?.message}
        {...register("password")}
      >
        <PasswordMeter value={password} />
      </PasswordField>
      <SubmitButton busy={isSubmitting} busyLabel="Creating your account…">
        Create account
      </SubmitButton>
    </form>
  )
}
