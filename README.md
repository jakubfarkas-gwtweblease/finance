# Finance

[Otvoriť Finance](https://jakubfarkas-gwtweblease.github.io/finance/)

Slovenský zápisník príjmov, výdavkov, predajov, payoutov, platieb a dlhov. Údaje sa ukladajú v zariadení do IndexedDB. Aplikácia nepoužíva cloudovú synchronizáciu ani analytiku.

## Pridanie na plochu iPhonu

1. Otvor odkaz v Safari a v ponuke zdieľania zvoľ **Pridať na plochu**.
2. Ak sa zobrazí možnosť **Otvoriť ako webovú apku**, ponechaj ju zapnutú a potvrď pridanie.
3. Prvýkrát otvor Finance z plochy s pripojením na internet. Stav nájdeš v **Nastavenia → Používanie offline**.
4. Zadaj počiatočné sumy alebo zvoľ **Obnoviť z CSV**.

## Prehľad a vzhľad

Horná karta ukazuje príjem za vybraný mesiac. Ťuknutím na sumu otvoríš rozpis. Pri chýbajúcom kurze uvidíš sumy v pôvodných menách a odkaz na kurzy. Dlaždice účtov ukazujú dnešné zostatky vrátane rezervy aj pri prezeraní staršieho mesiaca. Zámok označuje účet s daňovou rezervou. Po ťuknutí na účet uvidíš jeho meny, voľné peniaze a rezervu zvlášť.

Malý graf ukazuje, ako sa počas mesiaca menil súčet prijatých príjmov. Zobrazí sa pri príjmoch aspoň v dvoch rôznych dňoch, ak máš potrebné kurzy a zobrazené sumy. Ťuknutím na **Na úhradu** otvoríš všetky platby. Suma zahŕňa otvorené platby zo zvoleného mesačného prehľadu aj staršie neuhradené položky. Na konci aktuálneho mesiaca zahŕňa tiež blízke termíny do siedmich dní z ďalšieho mesiaca. Vedľa nájdeš zostávajúci dlh.

Predvolený je tmavý režim a gradient **Rose**. Paletou na karte alebo cez **Nastavenia → Farba karty** vyskúšaj ďalšie farby. Tlačidlom **Použiť farbu** zmeníš aj kartu v štatistikách. V nastaveniach zostáva voľba svetlého, tmavého a systémového režimu. Animácie rešpektujú obmedzenie pohybu v zariadení.

## FX payout

Zlatým tlačidlom **FX payout** alebo cez **+ → FX payout** zapíš prijatú odmenu. Po uložení sa zobrazí prijatá suma, rezerva a voľná časť. Zápis môžeš hneď vrátiť alebo pokračovať prevodom. Percento rezervy je predvolene 50 % a môžeš ho upraviť.

Ak už máš za vybraný mesiac payout, ťukni na jeho sumu v zlatom riadku. Uvidíš rozpis a podiel na mesačnom príjme, keď sa dá spočítať. Tlačidlom **+** v tom istom riadku pridáš ďalší payout. Prevody sa do príjmov druhý raz nezarátajú.

## Faktúry

Pri príjme, predaji aj payoute si vyber, či faktúru treba vystaviť. Pri podnikateľskom príjme sa predvolí **Chýba**, pri súkromnom **Netreba**. Rovnako sa zobrazia staršie zápisy bez uloženého stavu. Voľbu môžeš zmeniť aj priamo v detaile pohybu.

V **Pohyby → Faktúry** vyhľadaj platiteľa, označ príjmy a zvoľ **Označiť ako hotové**. V zozname sú všetky mesiace. Po vyhľadaní sa **Vybrať všetky** vzťahuje len na zobrazené výsledky. Celú zmenu môžeš vrátiť jedným krokom. Finance eviduje stav faktúry. Samotný doklad si vystavíš osobitne.

## Týždenné platby

Hneď pod hornou kartou je kalendár. Posuň ho prstom doľava alebo doprava. Ťuknutím na dátum otvoríš detail dňa. Tlačidlom **Dnes** sa vrátiš na aktuálny týždeň s dnešným dátumom.

Suma pri nadpise **Platby v týždni** počíta len neuhradené platby s posledným dňom splatnosti v zobrazenom týždni. Červená označuje omeškanie, oranžová termíny od dneška do siedmich dní vrátane. Ťukni na názov pre detail alebo na fajku pre zápis úhrady. Po potvrdení sa suma aktualizuje. Tlačidlom **Vrátiť** môžeš zápis vziať späť. Ak platbu presunieš do dlhu, peniaze sa z účtu odpočítajú až pri splatení.

## Zálohy

Pred zmenou zariadenia, adresy alebo prehliadača si v **Nastavenia → Záloha a obnova** stiahni CSV. Súbor obsahuje aj stavy faktúr, poznámky a zvolený vzhľad. Nie je šifrovaný. Finance načíta aj pôvodné CSV zálohy. Ulož si ho súkromne mimo repozitára. Obnova z pôvodného súboru nahradí aktuálne zápisy.

## Meny a aktualizácie

Na výber máš iba EUR, USD, GBP, THB, CZK a AED. Základom je EUR. Zvyšných päť kurzov môžeš zadať ručne alebo ich načítať tlačidlom **Aktualizovať kurzy** cez Frankfurter. Staršie záznamy v iných menách si zachovajú pôvodnú menu a posledný uložený kurz. Tieto kurzy sa už neaktualizujú. Požiadavka na kurzy neobsahuje tvoje pohyby. Na kontrolu novej verzie a stiahnutie kurzov potrebuješ internet.

Aktualizáciu spustíš cez **Nastavenia → Skontrolovať aktualizácie → Aktualizovať**.

## Písmo

Na zariadeniach Apple sa používa systémové písmo. Záložné písmo Inter je uložené v aplikácii v zmenšenom rozsahu znakov pod [licenciou SIL OFL 1.1](./Inter-OFL.txt).
