import pandas as pd
import matplotlib.pyplot as plt


def menu():
    print("""
=============================================
SISTEMA DE ANÁLISE DE FUTEBOL
=============================================

1 - Carregar os ficheiros CSV
2 - Consultar equipas e jogos
3 - Consultar resultados por equipa
4 - Construir a classificação
5 - Analisar golos do campeonato
6 - Analisar espectadores
7 - Gráfico da classificação
8 - Gráfico de golos por jornada
9 - Gráfico de vitórias, empates e derrotas
10 - Gráfico de espectadores por equipa
0 - Sair

=============================================
""")


def carregar_ficheiros():
    try:
        equipas = pd.read_csv("equipas.csv", sep=";")
        jogos = pd.read_csv("jogos.csv", sep=";")
    except Exception:
        print("Erro ao carregar os ficheiros.")
        return None, None, None

    # cruzar os dois ficheiros: nome da equipa da casa
    casa = equipas[["ID_Equipa", "Equipa"]]
    casa.columns = ["ID_Casa", "Casa"]
    completo = jogos.merge(casa, on="ID_Casa")

    # cruzar os dois ficheiros: nome da equipa visitante
    fora = equipas[["ID_Equipa", "Equipa"]]
    fora.columns = ["ID_Fora", "Fora"]
    completo = completo.merge(fora, on="ID_Fora")

    completo["TotalGolos"] = completo["GolosCasa"] + completo["GolosFora"]
    completo = completo.sort_values(by=["ID_Jogo"])

    print("Ficheiros carregados com sucesso.")
    print("Equipas:", len(equipas), "registos")
    print("Jogos:", len(jogos), "registos")
    return equipas, jogos, completo


def consultar(equipas, completo):
    print("1 - Ver equipas")
    print("2 - Ver jogos")
    op = input("Opção: ")

    if op == "1":
        print(equipas)
    elif op == "2":
        print(completo[["Data", "Jornada", "Casa", "GolosCasa", "GolosFora", "Fora", "Espectadores"]])
    else:
        print("Opção inválida.")


def resultados_equipa(completo):
    nome = input("Nome da equipa: ")

    res = completo[(completo["Casa"] == nome) | (completo["Fora"] == nome)]
    if len(res) == 0:
        print("Não existem resultados.")
        return

    res = res.sort_values(by=["Data"])
    for i in res.index:
        linha = res.loc[i]

        if linha["Casa"] == nome:
            adversario = linha["Fora"]
            marcados = linha["GolosCasa"]
            sofridos = linha["GolosFora"]
        else:
            adversario = linha["Casa"]
            marcados = linha["GolosFora"]
            sofridos = linha["GolosCasa"]

        if marcados > sofridos:
            resultado = "Vitória"
        elif marcados == sofridos:
            resultado = "Empate"
        else:
            resultado = "Derrota"

        print(f"{linha['Data']} | Adversário: {adversario} | {marcados} - {sofridos} | {resultado}")


def calcular_classificacao(equipas, jogos):
    nomes = []
    jogados = []
    vitorias = []
    empates = []
    derrotas = []
    marcados = []
    sofridos = []

    for i in equipas.index:
        id_equipa = equipas.loc[i]["ID_Equipa"]
        em_casa = jogos[jogos["ID_Casa"] == id_equipa]
        fora = jogos[jogos["ID_Fora"] == id_equipa]

        v = len(em_casa[em_casa["GolosCasa"] > em_casa["GolosFora"]]) + len(fora[fora["GolosFora"] > fora["GolosCasa"]])
        e = len(em_casa[em_casa["GolosCasa"] == em_casa["GolosFora"]]) + len(fora[fora["GolosFora"] == fora["GolosCasa"]])
        d = len(em_casa[em_casa["GolosCasa"] < em_casa["GolosFora"]]) + len(fora[fora["GolosFora"] < fora["GolosCasa"]])

        nomes.append(equipas.loc[i]["Equipa"])
        jogados.append(len(em_casa) + len(fora))
        vitorias.append(v)
        empates.append(e)
        derrotas.append(d)
        marcados.append(em_casa["GolosCasa"].sum() + fora["GolosFora"].sum())
        sofridos.append(em_casa["GolosFora"].sum() + fora["GolosCasa"].sum())

    dados = {
        "Equipa": nomes,
        "J": jogados,
        "V": vitorias,
        "E": empates,
        "D": derrotas,
        "GM": marcados,
        "GS": sofridos,
    }

    tabela = pd.DataFrame(dados)
    tabela["DG"] = tabela["GM"] - tabela["GS"]
    tabela["Pts"] = tabela["V"] * 3 + tabela["E"]

    tabela = tabela.sort_values(by=["Pts", "DG", "GM"], ascending=False)
    tabela = tabela.reset_index(drop=True)
    return tabela


def classificacao(equipas, jogos):
    tabela = calcular_classificacao(equipas, jogos)
    print(tabela)


def analisar_golos(equipas, jogos, completo):
    print("Total de golos:", completo["TotalGolos"].sum())
    print("Média de golos por jogo:", completo["TotalGolos"].mean())

    i = completo["TotalGolos"].idxmax()
    res = completo.loc[i]
    print(f"Jogo com mais golos: {res['Casa']} {res['GolosCasa']} - {res['GolosFora']} {res['Fora']} ({res['TotalGolos']} golos)")

    tabela = calcular_classificacao(equipas, jogos)

    print("Equipa com mais golos marcados:")
    print(tabela[tabela["GM"] == tabela["GM"].max()][["Equipa", "GM"]])

    print("Equipa com menos golos sofridos:")
    print(tabela[tabela["GS"] == tabela["GS"].min()][["Equipa", "GS"]])


def analisar_espectadores(completo):
    print("Total de espectadores:", completo["Espectadores"].sum())
    print("Média de espectadores por jogo:", completo["Espectadores"].mean())

    i = completo["Espectadores"].idxmax()
    res = completo.loc[i]
    print(f"Jogo com maior assistência: {res['Casa']} {res['GolosCasa']} - {res['GolosFora']} {res['Fora']} ({res['Espectadores']} espectadores)")

    print("Média de espectadores nos jogos em casa:")
    resumo = completo.groupby("Casa")["Espectadores"].mean()
    print(resumo)


def grafico_classificacao(equipas, jogos):
    tabela = calcular_classificacao(equipas, jogos)
    tabela = tabela.sort_values(by=["Pts", "DG", "GM"])

    plt.figure()
    plt.barh(tabela["Equipa"], tabela["Pts"])
    plt.title("Classificação do campeonato")
    plt.xlabel("Pontos")
    plt.ylabel("Equipa")
    plt.tight_layout()
    plt.savefig("grafico_classificacao.png")
    plt.show()


def grafico_golos_jornada(completo):
    resumo = completo.groupby("Jornada", as_index=False)["TotalGolos"].sum()

    plt.figure()
    plt.plot(resumo["Jornada"], resumo["TotalGolos"], marker="o")
    plt.title("Total de golos por jornada")
    plt.xlabel("Jornada")
    plt.ylabel("Golos")
    plt.tight_layout()
    plt.savefig("grafico_golos_jornada.png")
    plt.show()


def grafico_resultados(jogos):
    vitorias_casa = len(jogos[jogos["GolosCasa"] > jogos["GolosFora"]])
    empates = len(jogos[jogos["GolosCasa"] == jogos["GolosFora"]])
    vitorias_fora = len(jogos[jogos["GolosCasa"] < jogos["GolosFora"]])

    valores = [vitorias_casa, empates, vitorias_fora]
    nomes = ["Vitórias da casa", "Empates", "Vitórias do visitante"]

    plt.figure()
    plt.pie(valores, labels=nomes, autopct="%1.1f%%")
    plt.title("Distribuição dos resultados")
    plt.savefig("grafico_resultados.png")
    plt.show()


def grafico_espectadores(completo):
    resumo = completo.groupby("Casa")["Espectadores"].mean()

    plt.figure()
    plt.bar(resumo.index, resumo.values)
    plt.title("Média de espectadores nos jogos em casa")
    plt.xlabel("Equipa")
    plt.ylabel("Espectadores")
    plt.xticks(rotation=45)
    plt.tight_layout()
    plt.savefig("grafico_espectadores.png")
    plt.show()


if __name__ == "__main__":
    equipas = None
    jogos = None
    completo = None

    while True:
        menu()
        opcao = input("Opção: ")

        if opcao == "1":
            equipas, jogos, completo = carregar_ficheiros()

        elif opcao == "0":
            print("Até breve.")
            break

        elif equipas is None:
            print("Carregue primeiro os ficheiros CSV (opção 1).")

        elif opcao == "2":
            consultar(equipas, completo)

        elif opcao == "3":
            resultados_equipa(completo)

        elif opcao == "4":
            classificacao(equipas, jogos)

        elif opcao == "5":
            analisar_golos(equipas, jogos, completo)

        elif opcao == "6":
            analisar_espectadores(completo)

        elif opcao == "7":
            grafico_classificacao(equipas, jogos)

        elif opcao == "8":
            grafico_golos_jornada(completo)

        elif opcao == "9":
            grafico_resultados(jogos)

        elif opcao == "10":
            grafico_espectadores(completo)

        else:
            print("Opção inválida.")
