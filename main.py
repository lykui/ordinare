# -*- coding: utf-8 -*-
# SISTEMA DE ANALISE DE FUTEBOL
# Pandas (CSV e dados) + Matplotlib (graficos)

import pandas as pd
import matplotlib.pyplot as plt

# DataFrames globais (comecam vazios ate carregar os ficheiros)
equipas = None
jogos = None
jogos_nomes = None   # jogos com os nomes das equipas (em vez dos IDs)


# ---------------------------------------------------------------
# MENU
# ---------------------------------------------------------------
def mostrar_menu():
    print()
    print("=" * 45)
    print("SISTEMA DE ANÁLISE DE FUTEBOL")
    print("=" * 45)
    print("1 - Carregar os ficheiros CSV")
    print("2 - Consultar equipas e jogos")
    print("3 - Consultar resultados por equipa")
    print("4 - Construir a classificação")
    print("5 - Analisar golos do campeonato")
    print("6 - Analisar espectadores")
    print("7 - Gráfico da classificação")
    print("8 - Gráfico de golos por jornada")
    print("9 - Gráfico de vitórias, empates e derrotas")
    print("10 - Gráfico de espectadores por equipa")
    print("0 - Sair")
    print("=" * 45)


# ---------------------------------------------------------------
# FUNCOES AUXILIARES
# ---------------------------------------------------------------
def dados_carregados():
    """Verifica se a opcao 1 ja foi feita."""
    if equipas is None or jogos is None:
        print("Primeiro tem de carregar os ficheiros (opção 1).")
        return False
    return True


def juntar_nomes():
    """Cruza jogos com equipas (merge) para ter o nome da casa e do fora."""
    global jogos_nomes

    # Nomes das equipas da casa
    casa = equipas[["ID_Equipa", "Equipa"]]
    casa = casa.rename(columns={"ID_Equipa": "ID_Casa", "Equipa": "Casa"})
    tabela = jogos.merge(casa, on="ID_Casa")

    # Nomes das equipas visitantes
    fora = equipas[["ID_Equipa", "Equipa"]]
    fora = fora.rename(columns={"ID_Equipa": "ID_Fora", "Equipa": "Fora"})
    tabela = tabela.merge(fora, on="ID_Fora")

    jogos_nomes = tabela.sort_values("ID_Jogo")


def guardar_grafico(nome_ficheiro):
    """Guarda o grafico em PNG, mostra-o e fecha-o."""
    plt.savefig(nome_ficheiro)
    print("Gráfico guardado em", nome_ficheiro)
    plt.show()
    plt.close()


# ---------------------------------------------------------------
# OPCAO 1 - Carregar CSV
# ---------------------------------------------------------------
def carregar_ficheiros():
    global equipas, jogos
    try:
        # Os ficheiros usam ';' como separador e tem BOM (utf-8-sig)
        equipas = pd.read_csv("equipas.csv", sep=";", encoding="utf-8-sig")
        jogos = pd.read_csv("jogos.csv", sep=";", encoding="utf-8-sig")
    except FileNotFoundError:
        print("Erro: ficheiros CSV não encontrados na pasta do programa.")
        return

    juntar_nomes()
    print("Ficheiros carregados com sucesso!")
    print("Equipas:", len(equipas), "registos")
    print("Jogos:", len(jogos), "registos")


# ---------------------------------------------------------------
# OPCAO 2 - Consultar equipas e jogos
# ---------------------------------------------------------------
def consultar_equipas_jogos():
    if not dados_carregados():
        return

    print("1 - Ver equipas")
    print("2 - Ver jogos")
    escolha = input("Escolha: ")

    if escolha == "1":
        print()
        print(equipas.to_string(index=False))
    elif escolha == "2":
        colunas = ["ID_Jogo", "Data", "Jornada", "Casa",
                   "GolosCasa", "GolosFora", "Fora", "Espectadores"]
        print()
        print(jogos_nomes[colunas].to_string(index=False))
    else:
        print("Opção inválida.")


# ---------------------------------------------------------------
# OPCAO 3 - Resultados por equipa
# ---------------------------------------------------------------
def resultados_por_equipa():
    if not dados_carregados():
        return

    nome = input("Nome da equipa: ").strip().lower()

    # Procura equipas cujo nome contem o texto escrito
    encontradas = equipas[equipas["Equipa"].str.lower().str.contains(nome, regex=False)]

    if nome == "" or len(encontradas) == 0:
        print("Equipa não encontrada. Equipas existentes:")
        print(equipas["Equipa"].to_string(index=False))
        return
    if len(encontradas) > 1:
        print("Escreva o nome com mais detalhe. Encontradas:")
        print(encontradas["Equipa"].to_string(index=False))
        return

    equipa = encontradas.iloc[0]["Equipa"]

    # Jogos em que a equipa jogou (em casa ou fora)
    filtro = (jogos_nomes["Casa"] == equipa) | (jogos_nomes["Fora"] == equipa)
    seus_jogos = jogos_nomes[filtro].sort_values("Data")

    print()
    print("Jogos de", equipa)
    print("-" * 70)
    for i, linha in seus_jogos.iterrows():
        if linha["Casa"] == equipa:
            adversario = linha["Fora"]
            golos_eq = linha["GolosCasa"]
            golos_adv = linha["GolosFora"]
            local = "Casa"
        else:
            adversario = linha["Casa"]
            golos_eq = linha["GolosFora"]
            golos_adv = linha["GolosCasa"]
            local = "Fora"

        if golos_eq > golos_adv:
            resultado = "Vitória"
        elif golos_eq == golos_adv:
            resultado = "Empate"
        else:
            resultado = "Derrota"

        print(linha["Data"], "|", local, "| vs", adversario,
              "|", golos_eq, "-", golos_adv, "|", resultado)


# ---------------------------------------------------------------
# OPCAO 4 - Classificacao
# ---------------------------------------------------------------
def calcular_classificacao():
    """Devolve um DataFrame com a classificacao (nao imprime)."""
    linhas = []

    for i, eq in equipas.iterrows():
        id_eq = eq["ID_Equipa"]
        em_casa = jogos[jogos["ID_Casa"] == id_eq]
        fora = jogos[jogos["ID_Fora"] == id_eq]

        vitorias = (em_casa["GolosCasa"] > em_casa["GolosFora"]).sum() + \
                   (fora["GolosFora"] > fora["GolosCasa"]).sum()
        empates = (em_casa["GolosCasa"] == em_casa["GolosFora"]).sum() + \
                  (fora["GolosFora"] == fora["GolosCasa"]).sum()
        derrotas = (em_casa["GolosCasa"] < em_casa["GolosFora"]).sum() + \
                   (fora["GolosFora"] < fora["GolosCasa"]).sum()

        marcados = em_casa["GolosCasa"].sum() + fora["GolosFora"].sum()
        sofridos = em_casa["GolosFora"].sum() + fora["GolosCasa"].sum()

        linhas.append({
            "Equipa": eq["Equipa"],
            "J": len(em_casa) + len(fora),
            "V": vitorias,
            "E": empates,
            "D": derrotas,
            "GM": marcados,
            "GS": sofridos,
            "DG": marcados - sofridos,
            "Pts": vitorias * 3 + empates
        })

    tabela = pd.DataFrame(linhas)
    tabela = tabela.sort_values(by=["Pts", "DG", "GM"], ascending=False)
    tabela = tabela.reset_index(drop=True)
    tabela.index = tabela.index + 1      # posicoes comecam em 1
    return tabela


def mostrar_classificacao():
    if not dados_carregados():
        return
    tabela = calcular_classificacao()
    print()
    print("CLASSIFICAÇÃO")
    print("(J=Jogos V=Vitórias E=Empates D=Derrotas GM=Golos marcados "
          "GS=Golos sofridos DG=Diferença Pts=Pontos)")
    print(tabela.to_string())


# ---------------------------------------------------------------
# OPCAO 5 - Golos
# ---------------------------------------------------------------
def analisar_golos():
    if not dados_carregados():
        return

    total_golos_jogo = jogos_nomes["GolosCasa"] + jogos_nomes["GolosFora"]
    total = total_golos_jogo.sum()
    media = total_golos_jogo.mean()

    # Jogo com mais golos
    pos = total_golos_jogo.idxmax()
    jogo = jogos_nomes.loc[pos]

    tabela = calcular_classificacao()
    mais_marcados = tabela[tabela["GM"] == tabela["GM"].max()]
    menos_sofridos = tabela[tabela["GS"] == tabela["GS"].min()]

    print()
    print("Total de golos:", total)
    print("Média de golos por jogo:", round(media, 2))
    print("Jogo com mais golos:", jogo["Casa"], jogo["GolosCasa"], "-",
          jogo["GolosFora"], jogo["Fora"],
          "(" + str(total_golos_jogo[pos]) + " golos, jornada",
          str(jogo["Jornada"]) + ")")
    for i, linha in mais_marcados.iterrows():
        print("Equipa com mais golos marcados:", linha["Equipa"],
              "(" + str(linha["GM"]) + ")")
    for i, linha in menos_sofridos.iterrows():
        print("Equipa com menos golos sofridos:", linha["Equipa"],
              "(" + str(linha["GS"]) + ")")


# ---------------------------------------------------------------
# OPCAO 6 - Espectadores
# ---------------------------------------------------------------
def media_espectadores_casa():
    """Serie com a media de espectadores nos jogos em casa de cada equipa."""
    media = jogos_nomes.groupby("Casa")["Espectadores"].mean()
    return media.round(0)


def analisar_espectadores():
    if not dados_carregados():
        return

    total = jogos_nomes["Espectadores"].sum()
    media = jogos_nomes["Espectadores"].mean()

    pos = jogos_nomes["Espectadores"].idxmax()
    jogo = jogos_nomes.loc[pos]

    print()
    print("Total de espectadores:", total)
    print("Média de espectadores por jogo:", round(media, 2))
    print("Jogo com maior assistência:", jogo["Casa"], jogo["GolosCasa"], "-",
          jogo["GolosFora"], jogo["Fora"],
          "(" + str(jogo["Espectadores"]) + " espectadores)")
    print()
    print("Média de espectadores nos jogos em casa:")
    print(media_espectadores_casa().to_string())


# ---------------------------------------------------------------
# OPCAO 7 - Grafico da classificacao
# ---------------------------------------------------------------
def grafico_classificacao():
    if not dados_carregados():
        return
    tabela = calcular_classificacao()

    plt.figure(figsize=(10, 6))
    plt.barh(tabela["Equipa"], tabela["Pts"], color="steelblue")
    plt.gca().invert_yaxis()          # 1.o classificado fica no topo
    plt.title("Classificação do Campeonato")
    plt.xlabel("Pontos")
    plt.ylabel("Equipas")
    plt.tight_layout()
    guardar_grafico("grafico_classificacao.png")


# ---------------------------------------------------------------
# OPCAO 8 - Golos por jornada
# ---------------------------------------------------------------
def grafico_golos_jornada():
    if not dados_carregados():
        return

    golos = jogos["GolosCasa"] + jogos["GolosFora"]
    por_jornada = golos.groupby(jogos["Jornada"]).sum()

    plt.figure(figsize=(10, 6))
    plt.plot(por_jornada.index, por_jornada.values, marker="o",
             color="green", label="Golos")
    plt.title("Total de Golos por Jornada")
    plt.xlabel("Jornada")
    plt.ylabel("Total de golos")
    plt.xticks(por_jornada.index)
    plt.legend()
    plt.grid(True)
    plt.tight_layout()
    guardar_grafico("grafico_golos_jornada.png")


# ---------------------------------------------------------------
# OPCAO 9 - Grafico circular de resultados
# ---------------------------------------------------------------
def grafico_resultados():
    if not dados_carregados():
        return

    vit_casa = (jogos["GolosCasa"] > jogos["GolosFora"]).sum()
    empates = (jogos["GolosCasa"] == jogos["GolosFora"]).sum()
    vit_fora = (jogos["GolosCasa"] < jogos["GolosFora"]).sum()

    valores = [vit_casa, empates, vit_fora]
    nomes = ["Vitórias da casa", "Empates", "Vitórias do visitante"]

    plt.figure(figsize=(8, 8))
    plt.pie(valores, labels=nomes, autopct="%1.1f%%",
            colors=["steelblue", "gold", "tomato"])
    plt.title("Distribuição dos Resultados")
    plt.legend(loc="lower right")
    plt.tight_layout()
    guardar_grafico("grafico_resultados.png")


# ---------------------------------------------------------------
# OPCAO 10 - Espectadores por equipa
# ---------------------------------------------------------------
def grafico_espectadores():
    if not dados_carregados():
        return
    media = media_espectadores_casa()

    plt.figure(figsize=(10, 6))
    plt.bar(media.index, media.values, color="darkorange",
            label="Média em casa")
    plt.title("Média de Espectadores nos Jogos em Casa")
    plt.xlabel("Equipas")
    plt.ylabel("Média de espectadores")
    plt.xticks(rotation=45, ha="right")
    plt.legend()
    plt.tight_layout()
    guardar_grafico("grafico_espectadores.png")


# ---------------------------------------------------------------
# PROGRAMA PRINCIPAL
# ---------------------------------------------------------------
def main():
    while True:
        mostrar_menu()
        opcao = input("Escolha uma opção: ").strip()

        if opcao == "1":
            carregar_ficheiros()
        elif opcao == "2":
            consultar_equipas_jogos()
        elif opcao == "3":
            resultados_por_equipa()
        elif opcao == "4":
            mostrar_classificacao()
        elif opcao == "5":
            analisar_golos()
        elif opcao == "6":
            analisar_espectadores()
        elif opcao == "7":
            grafico_classificacao()
        elif opcao == "8":
            grafico_golos_jornada()
        elif opcao == "9":
            grafico_resultados()
        elif opcao == "10":
            grafico_espectadores()
        elif opcao == "0":
            print("Programa terminado.")
            break
        else:
            print("Opção inválida. Tente novamente.")


main()
