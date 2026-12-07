import { useEffect, useState, type FormEvent } from 'react'
import { Eye, EyeOff, KeyRound, Trash2, X } from 'lucide-react'
import { obterTokenSessao } from '../api/client'
import { usePlataforma } from '../context/PlataformaContext'

export default function DialogoToken() {
  const {
    dialogoTokenAberto,
    setDialogoTokenAberto,
    atualizarTokenSessao,
    tokenAtivo,
    erroAuth,
  } = usePlataforma()

  const [valor, setValor] = useState('')
  const [mostrar, setMostrar] = useState(false)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (!dialogoTokenAberto) return
    setValor(obterTokenSessao() ?? '')
    setMostrar(false)

    const aoPressionarEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDialogoTokenAberto(false)
    }
    window.addEventListener('keydown', aoPressionarEsc)
    return () => window.removeEventListener('keydown', aoPressionarEsc)
  }, [dialogoTokenAberto, setDialogoTokenAberto])

  if (!dialogoTokenAberto) return null

  const aoSalvar = async (e: FormEvent) => {
    e.preventDefault()
    setSalvando(true)
    try {
      await atualizarTokenSessao(valor)
      setDialogoTokenAberto(false)
    } finally {
      setSalvando(false)
    }
  }

  const aoLimpar = async () => {
    setSalvando(true)
    try {
      await atualizarTokenSessao(null)
      setValor('')
      setDialogoTokenAberto(false)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      onClick={() => setDialogoTokenAberto(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-dialogo-token"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-borda bg-cartao p-5 text-tinta shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex rounded-lg bg-marinho/10 p-2 text-marinho">
              <KeyRound size={18} />
            </span>
            <div>
              <h2 id="titulo-dialogo-token" className="text-base font-semibold">
                Token Bearer da Sessão
              </h2>
              <p className="text-xs text-tinta-suave">
                Armazenado somente na sessão atual do navegador.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Fechar janela de token"
            onClick={() => setDialogoTokenAberto(false)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-tinta-suave hover:bg-papel hover:text-tinta"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={aoSalvar} className="mt-4 space-y-4">
          {erroAuth && (
            <p className="rounded-lg border border-amber-500/40 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              A API retornou HTTP 401/403 (PORTINARI_AUTH_MODE=token). Informe o token configurado no servidor.
            </p>
          )}

          <div>
            <label htmlFor="campo-token-bearer" className="block text-xs font-semibold text-tinta">
              Token de acesso (`PORTINARI_API_TOKEN`)
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                id="campo-token-bearer"
                type={mostrar ? 'text' : 'password'}
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                placeholder="Cole o token Bearer do servidor..."
                autoFocus
                className="w-full rounded-lg border border-borda bg-papel px-3 py-2 text-sm text-tinta"
              />
              <button
                type="button"
                aria-label={mostrar ? 'Ocultar token' : 'Mostrar token'}
                onClick={() => setMostrar((s) => !s)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-borda bg-papel text-tinta-suave hover:text-tinta"
              >
                {mostrar ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {tokenAtivo ? (
              <button
                type="button"
                disabled={salvando}
                onClick={aoLimpar}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-borda bg-papel px-3 py-2 text-xs font-medium text-tinta hover:bg-stone-200/70"
              >
                <Trash2 size={14} />
                Limpar token
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDialogoTokenAberto(false)}
                className="min-h-10 rounded-lg border border-borda bg-cartao px-3.5 py-2 text-xs font-medium text-tinta hover:bg-papel"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvando}
                className="min-h-10 rounded-lg bg-explorador px-4 py-2 text-xs font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-60"
              >
                {salvando ? 'Reconectando...' : 'Salvar e reconectar'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
