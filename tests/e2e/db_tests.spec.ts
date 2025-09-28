import { test } from "@playwright/test";
import { WTPPage } from "./fixtures";

test.describe("Application", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 800, height: 600 });
    // this is needed to omit the platform suffix so our testing pipelines work
    testInfo.snapshotSuffix = "";
  });

  // Chapter 8
  test("example 1", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from database1 import *
DB = Database("meine_datenbank")
DB.x = 0
print(DB.x)
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutputContains("0");
    await WTPpage.updateEditorContent(`
from database1 import *
DB = Database("meine_datenbank")
DB.x += 1
print(DB.x)
`);
    await WTPpage.runCode();
    await WTPpage.checkOutputContains("1");
  });

  test("example 2", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from database1 import *
DB = Database("meine_noten")
DB.noten = []
print(DB.noten)
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutputContains("[]");
    await WTPpage.updateEditorContent(`
from database1 import *

def durchschnitt(liste):
    summe = 0
    for zahl in liste:
        summe += zahl
    print(summe/len(liste))

DB = Database("meine_noten")
note = input ("Welche Note hast du?")
DB.noten.append(note)
print(DB.noten)
durchschnitt(DB.noten)
`);
    await WTPpage.runCode();
    await page.waitForTimeout(500);
    await WTPpage.writeTextInput("4");
    await WTPpage.execDone();
    await WTPpage.checkOutput(`
    [4]
    4.0`);
  });

  test("example 3", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from database1 import *
teilnehmer = Table("Vorname", "Alter")
teilnehmer.append("Usain",32)
teilnehmer.append("Elaine",25)
teilnehmer.append("Allyson",32)
teilnehmer.append("Christophe",27)
print(teilnehmer)
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutput(`
    [{'Vorname': 'Usain', 'Alter': 32}, {'Vorname': 'Elaine', 'Alter': 25}, {'Vorname': 'Allyson', 'Alter': 32}, {'Vorname': 'Christophe', 'Alter': 27}]
    `);
  });
  test("example 4, 5, 6", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from database1 import *
DB = Database("gemeinde_lauf")
DB.teilnehmer = Table("Vorname", "Alter")
DB.teilnehmer.append("Usain", 32)
DB.teilnehmer.append("Elaine", 25)
print(DB.teilnehmer)
`); // Example 4
    await WTPpage.runCode();
    await WTPpage.execDone();
    await page.waitForTimeout(500);
    // TODO: Screenshots comparison does not work in pipeline for DB
    // await expect(WTPpage.canvas).toHaveScreenshot("example4.png");
    await WTPpage.checkOutput(`
[{'Vorname': 'Usain', 'Alter': 32}, {'Vorname': 'Elaine', 'Alter': 25}]
`);
    await WTPpage.updateEditorContent(`
from database1 import *
DB = Database("gemeinde_lauf")
for eintrag in DB.teilnehmer:
    if eintrag["Alter"] > 30:
        print (eintrag["Vorname"], "ist")
        print (eintrag["Alter"], "Jahre alt")
`); // Example 5
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutput(`
Usain ist
32 Jahre alt
`);

    await WTPpage.updateEditorContent(`
from database1 import * 
DB = Database("gemeinde_lauf")
DB.junioren = Table("Vorname", "Alter")
DB.senioren = Table("Vorname", "Alter")
for eintrag in DB.teilnehmer:
    if eintrag["Alter"]<23:
        DB.junioren.append(eintrag)
    else:
        DB.senioren.append(eintrag)
print(DB.junioren)
print(DB.senioren)
`); // Example 6
    await WTPpage.runCode();
    await WTPpage.execDone();
    // TODO: Screenshots comparison does not work in pipeline for DB
    // await expect(WTPpage.canvas).toHaveScreenshot("example6.png");
    await WTPpage.checkOutput(`
[]
[{'Vorname': 'Usain', 'Alter': 32}, {'Vorname': 'Elaine', 'Alter': 25}]    
`);
  });

  test("example 7", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from database1 import *

def berechne_schnitt(eintrag):
    summe = 0
    anzahl = 0
    for note in eintrag["Noten"]:
        summe += note
        anzahl += 1
    eintrag["Schnitt"] = summe/anzahl

noten_table = Table("Fach", "Noten", "Schnitt")
noten_table.append("Infromatik", [5.5, 6, 5, 5.5])
noten_table.append("Mathematik", [4, 4.5, 4.25])

for eintrag in noten_table:
    berechne_schnitt(eintrag)
print(noten_table)
`);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutput(`
[{'Fach': 'Infromatik', 'Noten': [5.5, 6, 5, 5.5], 'Schnitt': 5.5}, {'Fach': 'Mathematik', 'Noten': [4, 4.5, 4.25], 'Schnitt': 4.25}]
`);
  });
});
