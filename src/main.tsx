import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Amplify, type ResourcesConfig } from 'aws-amplify'
import '@aws-amplify/ui-react/styles.css'
import { App } from './App'
import { amplifyOutputs, backendReady } from './lib/outputs'
import './index.css'

if (backendReady) {
  Amplify.configure(amplifyOutputs as unknown as ResourcesConfig)
}

const root = document.getElementById('root')
if (!root) {
  throw new Error('Root element missing')
}

createRoot(root).render(
  <StrictMode>{backendReady ? <App /> : <SetupScreen />}</StrictMode>,
)

function SetupScreen() {
  return (
    <main className="setup">
      <p className="eyebrow">Atelier · backend not deployed</p>
      <h1>Connect Amplify before signing in</h1>
      <p>
        This build is still using the placeholder <code>amplify_outputs.json</code>.
        Deploy the sandbox or the Amplify Hosting pipeline, then start the app again.
      </p>
      <ol>
        <li>
          <code>aws login</code>
        </li>
        <li>
          <code>npx ampx sandbox secret set GOOGLE_CLIENT_ID</code>
        </li>
        <li>
          <code>npx ampx sandbox secret set GOOGLE_CLIENT_SECRET</code>
        </li>
        <li>
          <code>npx ampx sandbox</code>
        </li>
      </ol>
      <p>The steps, including Google and Amplify Hosting, are in the README.</p>
    </main>
  )
}
