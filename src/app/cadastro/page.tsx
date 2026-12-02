import { Brand } from '@/components/brand'
import { SelfRegisterForm } from './self-register-form'
import classes from './cadastro.module.css'

// Fora do grupo (app): sem menu e sem login. A própria pessoa se cadastra, em geral pelo celular.
export default function CadastroPage() {
  return (
    <main className={classes.page}>
      <section className={classes.card}>
        <Brand />
        <div className={classes.intro}>
          <h1 className={classes.title}>Cadastro de membro</h1>
          <p className={classes.subtitle}>Preencha seus dados. Os campos com * são obrigatórios.</p>
        </div>
        <SelfRegisterForm />
      </section>
    </main>
  )
}
