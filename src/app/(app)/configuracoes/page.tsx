import { listParameters } from '@/lib/parameters'
import { ParametersView } from './parameters-view'

export default async function ConfiguracoesPage() {
  return <ParametersView rows={await listParameters()} />
}
