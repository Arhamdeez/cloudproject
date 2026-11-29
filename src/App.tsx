import { useEffect, useRef, useState } from 'react'
import { Authenticator } from '@aws-amplify/ui-react'
import { getCurrentUser, signIn, signInWithRedirect, signOut } from 'aws-amplify/auth'
import { Hub } from 'aws-amplify/utils'
import { SignedInApp } from './SignedInApp'

export function App() {
  const [username, setUsername] = useState<string | null>(null)
  const [sessionChecked, setSessionChecked] = useState(false)
  const [signInError, setSignInError] = useState<string | null>(null)
  const sessionGeneration = useRef(0)

  useEffect(() => {
    let active = true

    const readSession = () => {
      const generation = sessionGeneration.current
      void getCurrentUser()
        .then((current) => {
          if (active && generation === sessionGeneration.current) {
            setUsername(current.username)
          }
        })
        .catch(() => {
          if (active && generation === sessionGeneration.current) {
            setUsername(null)
          }
        })
        .finally(() => {
          if (active) {
            setSessionChecked(true)
          }
        })
    }

    readSession()
    const stop = Hub.listen('auth', ({ payload }) => {
      if (
        payload.event === 'signedIn' ||
        payload.event === 'signInWithRedirect_failure'
      ) {
        readSession()
      }
      if (payload.event === 'signedOut') {
        setUsername(null)
      }
    })

    return () => {
      active = false
      stop()
    }
  }, [])

  function leave() {
    sessionGeneration.current += 1
    setUsername(null)
    void signOut()
  }

  async function signInWithGoogle() {
    setSignInError(null)
    try {
      const current = await getCurrentUser()
      setUsername(current.username)
      return
    } catch {
      // No session yet, so Google can start a new one.
    }

    try {
      await signInWithRedirect({ provider: 'Google' })
    } catch (error) {
      if (alreadySignedIn(error)) {
        const current = await getCurrentUser()
        setUsername(current.username)
        return
      }
      setSignInError(error instanceof Error ? error.message : 'Google sign-in failed.')
    }
  }

  if (!sessionChecked) {
    return (
      <main className="setup">
        <p className="eyebrow">Atelier</p>
        <h1>Checking your session</h1>
      </main>
    )
  }

  if (username) {
    return (
      <div className="signed-in">
        <section className="app-slot">
          <SignedInApp username={username} onSignOut={leave} />
        </section>
      </div>
    )
  }

  return (
    <div className="gate">
      <section className="gate-copy">
        <p className="eyebrow">Department of Computer Science · FAST-NU Lahore</p>
        <h1>Atelier</h1>
        <p className="lede">
          Photo wall for the cloud computing project. Sign in with Google to upload
          pictures.
        </p>
        <ul>
          <li>Cognito groups: Users and Admins</li>
          <li>GraphQL: Photo, protected by the user pool</li>
          <li>REST: GET /profile, protected by a Cognito authorizer</li>
        </ul>
      </section>
      <section className="auth-panel">
        <button
          className="primary google-sign-in"
          type="button"
          onClick={() => void signInWithGoogle()}
        >
          Sign in with Google
        </button>
        {signInError ? <p className="error">{signInError}</p> : null}
        <Authenticator
          services={{
            async handleSignIn(input) {
              try {
                return await signIn(input)
              } catch (error) {
                if (!alreadySignedIn(error)) {
                  throw error
                }
                return { isSignedIn: true, nextStep: { signInStep: 'DONE' } }
              }
            },
          }}
        />
      </section>
    </div>
  )
}

function alreadySignedIn(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    error.name === 'UserAlreadyAuthenticatedException'
  )
}
