import { useEffect, useState } from 'react'
import { ImageOff } from 'lucide-react'
import { ErroApi, type ImagemObjeto } from '../api/client'

interface Props {
  carregar: () => Promise<ImagemObjeto>
  alt: string
  className?: string
  fallbackRotulo?: string
}

export default function ImagemAutenticada({
  carregar,
  alt,
  className = 'h-full w-full object-cover',
  fallbackRotulo,
}: Props) {
  const [src, setSrc] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let cancelado = false
    let objetoAtivo: ImagemObjeto | null = null

    setCarregando(true)
    setErro(null)
    setSrc(null)

    carregar()
      .then((objeto) => {
        if (cancelado) {
          objeto.revogar()
          return
        }
        objetoAtivo = objeto
        setSrc(objeto.url)
      })
      .catch((err: unknown) => {
        if (cancelado) return
        if (err instanceof ErroApi && err.status === 404) {
          setErro('Imagem não sincronizada localmente')
        } else if (err instanceof ErroApi && (err.status === 401 || err.status === 403)) {
          setErro('Autenticação necessária para exibir imagem')
        } else {
          setErro('Imagem indisponível')
        }
      })
      .finally(() => {
        if (!cancelado) setCarregando(false)
      })

    return () => {
      cancelado = true
      objetoAtivo?.revogar()
    }
  }, [carregar])

  if (carregando) {
    return (
      <div
        role="status"
        aria-label="Carregando imagem"
        className="flex h-full min-h-40 w-full items-center justify-center bg-papel/80 text-xs text-tinta-suave animate-pulse"
      >
        Carregando imagem...
      </div>
    )
  }

  if (erro || !src) {
    return (
      <div className="flex h-full min-h-40 w-full flex-col items-center justify-center gap-2 bg-papel/80 p-4 text-center text-xs text-tinta-suave">
        <ImageOff size={20} className="opacity-70" />
        <span>{fallbackRotulo ?? erro ?? 'Imagem indisponível'}</span>
      </div>
    )
  }

  return <img src={src} alt={alt} className={className} />
}
