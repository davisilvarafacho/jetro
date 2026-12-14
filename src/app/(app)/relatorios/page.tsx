import { Title } from '@mantine/core'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getOverloadedMembers } from '@/lib/overloaded-members'
import { fullName } from '@/lib/person-name'
import { getCurrentUser } from '@/lib/session'
import classes from './reports.module.css'

export default async function RelatoriosPage() {
  if (!(await getCurrentUser())) redirect('/login')
  const { limits, rows } = await getOverloadedMembers()

  return (
    <>
      <header>
        <Title order={1} className={classes.title}>Relatórios</Title>
      </header>

      <section aria-labelledby="service-load-title" className={classes.report}>
        <Title order={2} id="service-load-title" className={classes.reportTitle}>
          Sobrecarga de serviço
        </Title>
        <p className={classes.criteria}>
          Ministérios e células em que o membro lidera ou serve como sublíder. Meta de até {limits.goal} e perigo a partir de {limits.danger}.
        </p>

        <div className={classes.card} role="region" aria-label="Resultados do relatório" tabIndex={0}>
          <table className={classes.table} aria-labelledby="service-load-title">
            <thead>
              <tr>
                <th scope="col">Membro</th>
                <th scope="col" className={classes.number}>Ministérios</th>
                <th scope="col" className={classes.number}>Células</th>
                <th scope="col" className={classes.number} aria-sort="descending">Total</th>
                <th scope="col">Situação</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className={classes.empty}>Nenhum membro acima da meta de carga de serviço.</td>
                </tr>
              )}
              {rows.map((member) => (
                <tr key={member.id}>
                  <td>
                    <Link href={`/membros/${member.id}`} prefetch={false} className={classes.member}>
                      {fullName(member)}
                    </Link>
                  </td>
                  <td className={classes.number}>{member.ministries}</td>
                  <td className={classes.number}>{member.cells}</td>
                  <td className={classes.number}><strong>{member.total}</strong></td>
                  <td>
                    <span className={classes.level} data-level={member.level}>
                      {member.level === 'perigo' ? 'Perigo' : 'Aviso'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
