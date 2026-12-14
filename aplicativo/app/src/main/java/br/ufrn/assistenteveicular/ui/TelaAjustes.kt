package br.ufrn.assistenteveicular.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import br.ufrn.assistenteveicular.rede.DICA_DO_CABO
import br.ufrn.assistenteveicular.rede.Conexao
import br.ufrn.assistenteveicular.voz.OrigemDaVoz
import br.ufrn.assistenteveicular.turno.Assistente
import androidx.lifecycle.compose.collectAsStateWithLifecycle

@Composable
internal fun TelaAjustes(a: Assistente, conexao: Conexao, aoFechar: () -> Unit) {
  val atuais by a.ajustes.collectAsStateWithLifecycle()
  var endereco by rememberSaveable { mutableStateOf(atuais.endereco) }
  var token by rememberSaveable { mutableStateOf(atuais.token) }
  var vozDoServidor by rememberSaveable { mutableStateOf(atuais.vozDoServidor) }
  var falar by rememberSaveable { mutableStateOf(atuais.falarRespostas) }
  var pelosOculos by rememberSaveable { mutableStateOf(atuais.origemDaVoz != OrigemDaVoz.TELEFONE) }
  var simulados by rememberSaveable { mutableStateOf(atuais.origemDaVoz == OrigemDaVoz.SIMULADOS) }
  val cores = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = Cores.luz, unfocusedBorderColor = Cores.linha, focusedLabelColor = Cores.luz,
    unfocusedLabelColor = Cores.tinta3, cursorColor = Cores.luz, focusedTextColor = Cores.tinta, unfocusedTextColor = Cores.tinta,
    focusedSupportingTextColor = Cores.tinta3, unfocusedSupportingTextColor = Cores.tinta3,
  )

  Column(Modifier.fillMaxWidth().padding(start = 20.dp, end = 20.dp, bottom = 28.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
    Text("Servidor", style = MaterialTheme.typography.titleLarge, color = Cores.tinta)
    EstadoDaConexao(conexao)
    OutlinedTextField(
      value = endereco, onValueChange = { endereco = it }, label = { Text("Endereço") }, singleLine = true,
      modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp), colors = cores,
      supportingText = { Text("No mesmo Wi-Fi: o endereço que o servidor mostra ao subir, como 192.168.0.20:8787. Sem Wi-Fi, pelo cabo: ws://localhost:8787 com $DICA_DO_CABO.") },
    )
    OutlinedTextField(
      value = token, onValueChange = { token = it }, label = { Text("Token (API_TOKEN)") }, singleLine = true,
      modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp), colors = cores,
      visualTransformation = PasswordVisualTransformation(),
      supportingText = { Text("O API_TOKEN do servidor/.env. Só pelo cabo fica vazio.") },
    )
    Chave("Falar as respostas", "Desligado, a resposta só aparece na tela.", falar) { falar = it }
    Chave("Usar a voz do servidor", "Quando o servidor tem voz (Piper), ela fala; senão, a voz do telefone.", vozDoServidor, habilitada = falar) { vozDoServidor = it }
    Chave("Ouvir pelos óculos", "O reconhecimento roda nos óculos (DAT). Ele segue o idioma do app Meta AI.", pelosOculos) { pelosOculos = it }
    Chave("Óculos simulados", "Para testar sem os óculos: o simulador do DAT, com o microfone do telefone.", simulados, habilitada = pelosOculos) { simulados = it }
    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
      Botao("Salvar e conectar", principal = true) {
        val origem = when {
          !pelosOculos -> OrigemDaVoz.TELEFONE
          simulados -> OrigemDaVoz.SIMULADOS
          else -> OrigemDaVoz.OCULOS
        }
        a.salvarAjustes(atuais.copy(endereco = endereco, token = token, vozDoServidor = vozDoServidor, falarRespostas = falar, origemDaVoz = origem))
        aoFechar()
      }
      Botao("Reconectar", principal = false) { a.reconectar() }
    }
    // Sair esquece a chave e volta para a tela de entrada.
    Text(
      "Sair deste servidor", style = MaterialTheme.typography.labelLarge, color = Cores.vermelho,
      modifier = Modifier.clip(RoundedCornerShape(12.dp)).clickable(role = Role.Button) { aoFechar(); a.sair() }
        .padding(vertical = 10.dp, horizontal = 4.dp),
    )
  }
}

@Composable
private fun EstadoDaConexao(c: Conexao) {
  val (fundo, cor, texto) = when (c) {
    is Conexao.Ligada -> Triple(Cores.luzFundo, Cores.luzClara,
      "Conectado. Protocolo ${c.servidor.protocolo}, LLM ${c.servidor.llm ?: "desligado"}, voz ${c.servidor.voz}, busca ${c.servidor.busca ?: "não informada"}.")
    is Conexao.Conectando -> Triple(Cores.avisoFundo, Cores.aviso, "Conectando (tentativa ${c.tentativa}).")
    is Conexao.Falhou -> Triple(Cores.vermelhoFundo, Cores.vermelho,
      c.motivo + if (c.novaTentativaEmS > 0) " Nova tentativa em ${c.novaTentativaEmS} s." else "")
    Conexao.Desligada -> Triple(Cores.casco2, Cores.tinta2, "Desligado.")
  }
  Text(texto, style = MaterialTheme.typography.bodyMedium, color = cor,
    modifier = Modifier.fillMaxWidth().background(fundo, RoundedCornerShape(14.dp)).padding(12.dp))
}

@Composable
private fun Chave(titulo: String, ajuda: String, ligada: Boolean, habilitada: Boolean = true, aoMudar: (Boolean) -> Unit) {
  Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
    Column(Modifier.weight(1f).padding(end = 12.dp)) {
      Text(titulo, style = MaterialTheme.typography.titleMedium, color = if (habilitada) Cores.tinta else Cores.tinta3)
      Text(ajuda, style = MaterialTheme.typography.bodySmall, color = Cores.tinta3)
    }
    Switch(
      checked = ligada && habilitada, onCheckedChange = aoMudar, enabled = habilitada,
      colors = SwitchDefaults.colors(checkedTrackColor = Cores.luz, checkedThumbColor = Cores.fundo, uncheckedTrackColor = Cores.casco2),
    )
  }
}
