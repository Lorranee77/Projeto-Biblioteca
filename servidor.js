
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

function enviarArquivo(resposta, arquivo, tipo, status = 200) {
    const caminho = path.join(__dirname, arquivo);

    if (!fs.existsSync(caminho)) {
        resposta.writeHead(404);
        resposta.end("Arquivo não encontrado");
        return;
    }

    const conteudo = fs.readFileSync(caminho);

    resposta.writeHead(status, {
        "Content-Type": tipo
    });

    resposta.end(conteudo);
}


function carregarCliente() {
    const caminho = path.join(
        __dirname,
        "dados",
        "cliente.json"
    );

    const texto = fs.readFileSync(caminho, "utf-8");

    return JSON.parse(texto);
}


function autenticar(usuario, codigo) {
    const clientes = carregarCliente();

    for (let i = 0; i < clientes.length; i++) {

        const cliente = clientes[i];

        if (
            cliente.usuario === usuario &&
            cliente.codigo === codigo
        ) {
            return cliente;
        }
    }

    return null;
}


function escaparHTML(valor) {
    return String(valor)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}


function gerarPortal(cliente) {

    let linhas = "";

    const livros = cliente.livro || [];

  
    let totalPendencias = 0;
    let livrosComPendencia = 0;

    for (let i = 0; i < livros.length; i++) {

        const d = livros[i];

        const quantidade = Number(d.quantP) || 0;

        totalPendencias += quantidade;

        if (quantidade > 0) {
            livrosComPendencia++;
        }

        const classe = quantidade > 0 ? "pendente" : "ok";

        linhas += `
            <tr>
                <td>${escaparHTML(d.nome)}</td>

                <td>${escaparHTML(d.Autor)}</td>

                <td>${escaparHTML(d.data1)}</td>

                <td>${escaparHTML(d.data2)}</td>

                <td class="${classe}">
                    ${quantidade}
                </td>
            </tr>
        `;
    }

 
    let html = fs.readFileSync(
        path.join(__dirname, "paginas", "portal.html"),
        "utf-8"
    );

    html = html.replace(
        "{{NOME}}",
        escaparHTML(cliente.nome)
    );

    html = html.replace(
        "{{USUARIO}}",
        escaparHTML(cliente.usuario)
    );

    html = html.replace(
        "{{LIVROS}}",
        livros.length
    );

    html = html.replace(
        "{{PENDENCIA}}",
        livrosComPendencia
    );

    html = html.replace(
        "{{TOTAL}}",
        totalPendencias
    );

    html = html.replace(
        "{{TABELA}}",
        linhas
    );

    return html;
}

function processarLogin(requisicao, resposta) {

    let dados = "";

    requisicao.setEncoding("utf8");

    requisicao.on("data", function (parte) {
        dados += parte;
    });

    requisicao.on("end", function () {

        try {

            const formulario = new URLSearchParams(dados);

            const usuario = formulario.get("usuario");
            const codigo = formulario.get("codigo");

            const cliente = autenticar(usuario, codigo);

            resposta.setHeader("Cache-Control", "no-store");

            
            if (cliente === null) {

                console.log("Acesso negado");

                enviarArquivo(
                    resposta,
                    "paginas/erro.html",
                    "text/html; charset=utf-8",
                    401
                );

            } else {

                console.log(
                    "Acesso autorizado: " + cliente.usuario
                );

                const html = gerarPortal(cliente);

                resposta.writeHead(200, {
                    "Content-Type": "text/html; charset=utf-8"
                });

                resposta.end(html);
            }

        } catch (erro) {

            console.error("Erro:", erro);

            resposta.writeHead(500, {
                "Content-Type": "text/plain; charset=utf-8"
            });

            resposta.end("Erro interno do servidor");
        }
    });
}


const servidor = http.createServer(function (requisicao, resposta) {

    if (requisicao.method === "GET") {

        if (
            requisicao.url === "/" ||
            requisicao.url === "/index.html"
        ) {

            enviarArquivo(
                resposta,
                "index.html",
                "text/html; charset=utf-8"
            );

            return;
        }

        if (requisicao.url === "/estilo.css") {

            enviarArquivo(
                resposta,
                "estilo.css",
                "text/css; charset=utf-8"
            );

            return;
        }

        if (requisicao.url === "/app.js") {

            enviarArquivo(
                resposta,
                "app.js",
                "text/javascript; charset=utf-8"
            );

            return;
        }
    }

    if (
        requisicao.method === "POST" &&
        requisicao.url === "/login"
    ) {

        processarLogin(requisicao, resposta);

        return;
    }

    resposta.writeHead(404, {
        "Content-Type": "text/plain; charset=utf-8"
    });

    resposta.end("Página não encontrada");
});


servidor.listen(3000, "127.0.0.1", function () {

    console.log(
        "Servidor iniciado em http://localhost:3000"
    );

});
