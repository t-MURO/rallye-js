# Privateer career

Choose **Events → Privateer career**. Start in 1975 with €12,400 of game currency and two spare kits. Your first choice is a Lancia Stratos project or a prepared car. Both can run the first stage immediately. The trophy room counts a project as restored once all five assemblies reach full condition together.

Each series has three timed stages. Finish a series to unlock the next era in the garage. Buying or selecting a car enters its own era and resumes the next stage there. Rerunning a completed series pays a smaller finish fee, plus any prizes and contract income. Entry is free, even if your team has spent its last euro.

| Series | Three rounds |
| --- | --- |
| Group 4 | Monaco, Sweden, Finland |
| Group B | Portugal, Finland, Italy |
| Group A | Monaco, Kenya, Wales |
| World Rally Cars | Kenya, Germany, Wales |

The trophy room tracks your best result on each stage. Complete all three stages to earn bronze. Earn silver with three podiums and gold with three wins. Reruns can improve your trophy.

## Managing the team

- Workshop labor depends on wear. Each repair uses one kit. A stocked kit costs €450, compared with €650 delivered on site. You can carry twelve.
- Hiring the mechanic reduces labor by 40% and adds one spare kit per finish while space remains. The co-driver calls up to 0.6 seconds earlier and brings a €950 bonus for a run without a reset.
- Northline offers €900 per finish after your first stage. Apex Timing offers €2,400 per podium once you have earned one. You can sign one sponsor at a time.
- Two finishes with one manufacturer unlock a factory contract. That make pays €1,200 per finish and takes a further 20% off labor. Its benefits pause when you choose another make. You can switch contracts in **Crew & contracts**.

Completed stages and team decisions save locally under `rallye-privateer-1`. Restarting or leaving an unfinished stage returns you to the last saved team state. Historic career saves and backups are separate. Browser storage is tied to the current address and profile. If saving fails, the team screens show a warning.

Run `node --test privateer.test.js` for the economy and all four eras. Run `node privateer-smoke.mjs` to drive the first series in Chrome, restore a project, hire crew, sign deals, test reloading and replay, and enter Group B. Use `MATRIX=1 node privateer-smoke.mjs` to drive all twelve stages, buy and restore a car in every era, and verify all cups after reloading.
