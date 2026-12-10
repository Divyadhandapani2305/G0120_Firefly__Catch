# G0120_Firefly_Catch

A single-screen HTML5 Canvas game. Catch the target number of fireflies in each of five increasingly challenging levels, avoid the hazards, and keep your chances from running out.

## Play

1. Open the project folder in VS Code.
2. Install the **Live Server** extension if it is not already installed.
3. Right-click `index.html` and choose **Open with Live Server**.

The game runs in a modern browser with no build step or package dependencies.

## Controls

- **Desktop:** Move with the arrow keys or **W**, **A**, **S**, **D**.
- **Touch screens:** Use the directional pad below the meadow.
- **Pause:** Press **P** or **Escape**, or use the **Pause** and **Resume** buttons.
- Catch fireflies by touching them. A caught firefly adds one to the level goal.
- Avoid shadow moths. A collision costs one chance and briefly protects you from another hit.
- Each firefly that drifts away also costs one chance.
- Each level has its own catch target and timer. Complete the target to unlock the next level.
- Complete all five levels to win. Losing all three chances or running out of time ends the run.
- **Restart** starts the campaign over. Select **Next Level** after a level is completed; **Play Again** starts a fresh campaign.
- Use **Sound On / Sound Off** to toggle synthesized ambient tones and game sound effects. Audio starts after the first interaction because browsers require a user gesture.
