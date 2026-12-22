import { handle, type Db } from '../../../server/http'

export const onRequest = ({ request, env }: { request: Request; env: { DB: Db } }) => handle(request, env.DB, Date.now())
