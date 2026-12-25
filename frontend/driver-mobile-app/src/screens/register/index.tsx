// Signing in and registering, as Grab's driver app does it:
//   welcome → Google or Apple account → "New driver registration" → 6-digit SMS code → home
//   welcome → "Already registered? Log in" → phone number → 6-digit SMS code → home
import { useCallback, useState } from 'react'
import { Linking, View } from 'react-native'
import { SignInForm } from '@/screens/auth'
import { api, type CodeSent, type RegisterForm } from '@/lib/api'
import { showSms, track, useTestState } from '@/lib/events'
import { useDriver } from '@/lib/store'
import { Chooser, type Account } from './chooser'
import { Code } from './code'
import { Details } from './details'
import { LoginPhone } from './login'
import { Welcome, type Provider } from './welcome'

type Step =
  | { name: 'welcome' }
  | { name: 'chooser'; provider: Provider }
  | { name: 'details'; first: string; last: string }
  | { name: 'register-code'; form: RegisterForm; sent: CodeSent }
  | { name: 'login' }
  | { name: 'login-code'; phone: string; sent: CodeSent }
  | { name: 'password' }

const HELP = 'https://help.grab.com/'

export function Register() {
  const { epoch } = useTestState()
  // A new tester starts again from the welcome page
  return <Flow key={epoch} />
}

function Flow() {
  const { register, signInWithCode } = useDriver()
  const [step, setStep] = useState<Step>({ name: 'welcome' })
  const welcome = useCallback(() => setStep({ name: 'welcome' }), [])
  const picked = useCallback((a: Account) => setStep({ name: 'details', first: a.first, last: a.last }), [])

  return (
    <View className="flex-1 bg-white">
      <Welcome
        onProvider={(provider) => setStep({ name: 'chooser', provider })}
        onLogin={() => setStep({ name: 'login' })}
        onHelp={() => {
          track('help_opened')
          Linking.openURL(HELP)
        }}
      />

      {step.name === 'chooser' && <Chooser provider={step.provider} onClose={welcome} onPick={picked} />}

      {step.name === 'details' && <Details first={step.first} last={step.last} onClose={welcome} onSent={(form, sent) => setStep({ name: 'register-code', form, sent })}
          onExisting={async (phone) => {
            const sent = await api<CodeSent>('/login/start', { phone })
            if (sent.demoCode) showSms(sent.demoCode, phone)
            setStep({ name: 'login-code', phone, sent })
          }}
        />}

      {step.name === 'register-code' && (
        <Code
          sent={step.sent}
          phone={step.form.phone}
          onClose={() => setStep({ name: 'details', first: step.form.firstName, last: step.form.lastName })}
          finish={async (code) => {
            await register(step.form, code)
            track('registered')
          }}
          again={() => api<CodeSent>('/register/start', step.form)}
        />
      )}

      {step.name === 'login' && <LoginPhone onClose={welcome} onSent={(phone, sent) => setStep({ name: 'login-code', phone, sent })} onPassword={() => setStep({ name: 'password' })} />}

      {step.name === 'login-code' && (
        <Code
          sent={step.sent}
          phone={step.phone}
          onClose={() => setStep({ name: 'login' })}
          finish={async (code) => {
            await signInWithCode(step.phone, code)
            track('signed_in')
          }}
          again={() => api<CodeSent>('/login/start', { phone: step.phone })}
        />
      )}

      {step.name === 'password' && (
        <View className="absolute inset-0 bg-white">
          <SignInForm onNew={welcome} />
        </View>
      )}
    </View>
  )
}
