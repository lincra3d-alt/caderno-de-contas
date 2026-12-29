// Fonte única da versão do app: o campo "version" do package.json.
// Para publicar uma versão nova, atualize só esse campo (último
// número numa correção, número do meio numa função nova) e o app
// inteiro passa a mostrar a versão nova, sem caçar texto em tela
// nenhuma. O import de JSON é resolvido pelo Vite na compilação.
import { version } from "../../package.json";

export const VERSAO_APP = version;
export const VERSAO_EXIBIDA = `V${version}`;
