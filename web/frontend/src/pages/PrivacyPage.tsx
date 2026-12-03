import { Link } from "react-router-dom";
import { useAuth } from "../App";
import { Logo } from "../components";
import { retentionText, useSite } from "../site";

/** O aviso de privacidade (LGPD art. 9): o que é coletado, por quê, quem mais recebe, por quanto tempo e os direitos. */
export default function PrivacyPage() {
  const { user } = useAuth();
  const site = useSite();
  const contact = site?.contact;

  return (
    <div className="auth-shell">
      <header className="auth-header"><Logo to="/" large /></header>
      <main className="page medium doc">
        <div className="page-head">
          <h1>Aviso de privacidade</h1>
          <p>Como o Canine trata os seus dados, de acordo com a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).</p>
          {site && <p className="subtle small">Versão de {site.privacy_version}</p>}
        </div>

        <section>
          <h2>Quem é o responsável</h2>
          <p>
            {site?.operator
              ? <>O Canine é operado por {site.operator}, controlador dos dados pessoais descritos aqui.</>
              : <>O operador deste site do Canine é o controlador dos dados pessoais descritos aqui.</>}
            {contact ? <> Para qualquer dúvida ou pedido sobre os seus dados, escreva para <a href={`mailto:${contact}`}>{contact}</a>.</> : null}
          </p>
        </section>

        <section>
          <h2>O que guardamos</h2>
          <ul>
            <li>
              <strong>Sua conta:</strong> o nome, o e-mail e o ID da conta Google com que você entra. O Canine nunca vê a
              sua senha do Google.
            </li>
            <li>
              <strong>Seus projetos:</strong> as gravações que você envia, que podem mostrar telas, documentos, nomes,
              rostos e vozes; as capturas de tela e o texto da narração extraídos delas; e os documentos gerados.
            </li>
            <li>
              {site?.billing === "credits" ? (<>
                <strong>Seus templates</strong> e seus <strong>créditos</strong>: quantos você recebeu, comprou e gastou, em
                quais projetos, e as compras de créditos (quantidade, preço e data; nunca dados de cartão).
              </>) : (<>
                <strong>Seus templates</strong> e suas <strong>chaves de provedores de IA</strong>, guardadas criptografadas e
                usadas apenas para processar os seus próprios projetos; só os primeiros e últimos caracteres são exibidos.
              </>)}
            </li>
            <li>
              <strong>Registros de segurança:</strong> o endereço de onde vêm as suas requisições, para frear tentativas
              repetidas de login, e logs de erro do servidor.
            </li>
          </ul>
        </section>

        <section>
          <h2>Por quê</h2>
          <p>
            Para prestar o serviço que você pede: transformar suas gravações em documentos de processo (LGPD art. 7º, V), e
            para manter o serviço e as contas seguros (art. 7º, IX). Seus dados não são vendidos, não são usados para
            publicidade e não são usados pelo Canine para treinar modelos de IA.
          </p>
        </section>

        <section>
          <h2>Quem mais recebe</h2>
          <ul>
            {site?.billing === "credits" ? (
              <li>
                <strong>OpenAI</strong> (Estados Unidos) recebe as capturas de tela, o áudio e o texto de cada projeto para
                descrever as telas, transcrever a narração e escrever o documento. É uma transferência internacional
                (art. 33). Pelos termos da API da OpenAI, esses dados não são usados para treinar os modelos dela.
              </li>
            ) : (
              <li>
                <strong>O provedor de IA que você conectar</strong> recebe as capturas de tela e o texto de cada projeto para
                descrever as telas e escrever o documento: OpenAI, Anthropic ou Google (todos nos Estados Unidos, uma
                transferência internacional pelo art. 33), sob os termos da API desse provedor, que dizem se ele pode usar
                os dados para treinar modelos. Com a OpenAI ele também recebe o áudio, para transcrever a narração; com os
                demais, a narração é transcrita neste servidor. Com o Ollama deste servidor, nada sai do servidor.
              </li>
            )}
            <li><strong>O provedor de hospedagem</strong> mantém o servidor onde os dados ficam guardados.</li>
            {site?.billing === "credits" && (
            <li>
              <strong>Asaas</strong> (Brasil), quando você compra créditos: você paga na página dele, que coleta os dados de
              pagamento necessários (como nome, CPF e dados de cartão ou Pix) sob a política de privacidade dele.
            </li>
            )}
            <li><strong>Google</strong>, com que você entra, sabe quando você faz login no Canine.</li>
          </ul>
        </section>

        <section>
          <h2>Seus envios</h2>
          <p>
            Antes de enviar uma gravação você confirma que tem permissão: as pessoas que aparecem nela foram avisadas, e a
            empresa dona dela concorda com o processamento descrito aqui.
          </p>
        </section>

        <section>
          <h2>Por quanto tempo</h2>
          <ul>
            <li>
              As gravações (o vídeo, o áudio e as capturas que o documento não usa) são apagadas{" "}
              {site ? retentionText(site.retention_days) : "depois de um período definido"}.
            </li>
            <li>Os documentos e suas capturas ficam até você apagar o projeto ou a sua conta.</li>
            <li>Sua conta fica até você apagá-la.</li>
          </ul>
        </section>

        <section>
          <h2>Seus direitos</h2>
          <p>Pelo art. 18 da LGPD você pode:</p>
          <ul>
            <li>ver os dados guardados sobre você: baixe-os na página da sua conta;</li>
            <li>corrigi-los: mude o seu nome na página da conta (o e-mail acompanha a sua conta Google);</li>
            <li>apagá-los: apague projetos um a um, ou a conta inteira com tudo o que há nela;</li>
            <li>
              perguntar sobre qualquer outra coisa{contact ? <> em <a href={`mailto:${contact}`}>{contact}</a></> : null}, e
              reclamar à autoridade nacional (ANPD).
            </li>
          </ul>
        </section>

        <section>
          <h2>Cookies</h2>
          <p>O Canine usa um cookie para manter você conectado e outro, por alguns minutos, enquanto você entra com o Google. Não há cookies de análise nem de publicidade.</p>
        </section>

        <p><Link to={user ? "/account" : "/"} className="back">← Voltar</Link></p>
      </main>
    </div>
  );
}
