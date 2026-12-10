/**
 * Maps API error codes (SPEC §1 Standard Error Codes, §4.2) to what the form
 * shows. Branches on `code` only, never on the server's message text.
 * Returns `{ field, message }` for an inline field error or `{ message }` for
 * an alert above the form.
 */
export function describeAuthError(err) {
  switch (err?.code) {
    case "INVALID_CREDENTIALS":
      return { message: "That email and password don't match. Check for typos and try again." }
    case "EMAIL_TAKEN":
      return { field: "email", message: "This email already has an account." }
    case "USERNAME_TAKEN":
      return { field: "username", message: "That username is taken. Try another one." }
    case "VALIDATION_ERROR":
      return { message: err.message || "Some details aren't valid. Check the fields and try again." }
    case "NETWORK_ERROR":
      return { message: "Can't reach CramRumble right now. Check your connection and try again." }
    default:
      return { message: "Something went wrong on our side. Try again in a moment." }
  }
}
