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
            Photo wall for the cloud computing project. Sign in with Google to upload
            pictures.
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
