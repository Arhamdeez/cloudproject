import { Authenticator, useAuthenticator } from '@aws-amplify/ui-react'
import { SignedInApp } from './SignedInApp'

export function App() {
  return (
    <Authenticator.Provider>
      <Frame />
    </Authenticator.Provider>
  )
}

function Frame() {
  const { route } = useAuthenticator((context) => [context.route])
  const signedIn = route === 'authenticated'

  return (
    <div className={signedIn ? 'signed-in' : 'gate'}>
      {signedIn ? null : (
        <section className="gate-copy">
          <p className="eyebrow">Department of Computer Science · FAST-NU Lahore</p>
          <h1>Atelier</h1>
          <p className="lede">
            A shared photo wall. Google signs you in, S3 keeps the pictures, and AppSync
            remembers who put them there.
          </p>
          <ul>
            <li>Cognito groups: Users and Admins</li>
            <li>GraphQL: Photo, protected by the user pool</li>
            <li>REST: GET /profile, protected by a Cognito authorizer</li>
          </ul>
        </section>
      )}
      <section className={signedIn ? 'app-slot' : 'auth-panel'}>
        <Authenticator socialProviders={['google']}>
          {({ signOut, user }) => (
            <SignedInApp
              username={user?.username ?? 'signed-in'}
              onSignOut={() => {
                void signOut?.()
              }}
            />
          )}
        </Authenticator>
      </section>
    </div>
  )
}
