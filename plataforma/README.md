# Plataforma Web e API

Interface visual e API para explorar o acervo de Cândido Portinari e rodar os pipelines de análise sem editar código.

## Arquitetura

Leia [ARQUITETURA.md](ARQUITETURA.md) para consultar as rotas planejadas em `/api/v1`, a estrutura multi-acervo e o plano de implantação em dois estágios.

## Rodar o frontend (`plataforma/web/`)

Exige Node.js 20 ou superior.

```bash
cd plataforma/web
npm install
npm run dev
```

Acesse `http://localhost:8001` no navegador.

## Build estático

```bash
cd plataforma/web
npm run build
```

O pacote compilado fica em `plataforma/web/dist/`.
