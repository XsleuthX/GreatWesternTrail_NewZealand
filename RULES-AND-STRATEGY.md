# Learning a first game

Try the guided opening, then make one decision yourself each turn. Use **Test yourself** in the tutorial or **Hint** to predict a result. The explanation gives a page reference. You can change your answer freely. Only selecting a game action spends resources or moves a piece.

## Three decisions to practise

1. **What can I afford this trip?** Open **Player handbook → Ways to win → Read this table**. Check the cheapest worker in each column and the sheep on offer. At A a pair earns £2. Selling the pair, hiring at the row price and paying £3 extra for a hire are separate actions. At a slash you choose just one side.
2. **Which cards will I still have?** With Merino, English Leicester and a second Merino, two shearers can sell £5 of wool at E. Only two cards leave the hand. The extra Merino stays. Local wool 5 costs £2 transport, scores 2 VP and lets you uncover a benefit. Choose a free white disc to keep £3 of the income. Your next draw is uncertain.
3. **Can I finish in time?** Check how many bonus spaces are still open. One more stop can turn a losing delivery into a profitable one. It can also leave you too far away when someone fills the last space. Hint checks which opponents could reach Wellington in one normal ride. Additional moves and changes to the trail can alter the race.

## Ideas from players

These are experiments to try, separate from the printed rules. The discussion notes draw on publicly indexed portions of BoardGameGeek threads and a play report.

- [Shepherds, shearers and other openings](https://boardgamegeek.com/thread/3349235/very-heavily-skewed-towards-sheep-cards-and-sheari) includes conflicting experiences. If the shepherds you need are expensive, check whether your existing sheep could fund a wool delivery. If you build, choose a second source of points that the building supports. For example, when 5b is available, storehouses earn cash there and the extra ride keeps you moving.
- [Herding sheep in New Zealand](https://boardgamegeek.com/blog/12156/blogpost/153208/herding-sheep-in-new-zealand) describes wool income and earlier access to player-board benefits. Try comparing a wool sale now with keeping a valuable breed for Wellington.
- [Two-player speed and interactivity](https://boardgamegeek.com/thread/3497781/2p-variant-speed-and-interactivity) discusses pressure from shorter trips. Try skipping one low-value stop when your delivery is ready. The game uses the normal end condition. None of the proposed variants are required.

A way to check a sailing plan is to name the post before sailing. Foreign sheep 7 needs harbour C, a sale of at least £7, £3 transport and a usable disc. A £5 flock with one temporary certificate still falls £1 short, even with a full purse. Compare opening A first with using another turn to improve that flock.

## Rulebook checks

Page numbers refer to the English New Zealand rulebook and its four-page appendix.

| Topic | References | How the game handles it |
| --- | --- | --- |
| Setup | pp. 4–5, 10 | A worker or hazard drawn for a full section returns to the random draw during setup. During a Wellington visit an overflowing tile leaves play. This can change the result of a new game started with an older seed. |
| Exchanges | pp. 5, 18, 20 | The first turn allows an exchange after any required opening discard. Choose the number before looking. Finish the discard before another exchange. Revealing a sale resolves in one step. |
| Trail stops | pp. 7–8, 18 | Count occupied locations and Wellington. Only the endpoint grants actions. A hazard or a rival building still allows one single auxiliary action. |
| Construction and pasture | pp. 12, 14 and appendix pp. 1, 3 | The building reference on p. 14 conflicts with the tile. The game follows the appendix and builds at D. On 1b you can take a smaller certificate reward once and still use the auxiliary slot. |
| Wellington | pp. 9–11, 17 and appendix p. 4 | Play an action or objective on arrival before choosing sheep or certificates, or after step four. Selecting even zero certificates starts that action. The four steps stay together. |
| Delivery and scoring | pp. 9–10, 16, 19 | Only the revealed cards leave your hand. Local sheep 0 costs 8 VP every time. Occupying both local sheep 1 and 3 costs 3 VP once. Local sheep 0 and 21 and local wool 13 allow repeats. The last bonus space earns 5 VP and every other player gets one last turn. |
| Medium harbours | pp. 15, 20 | The game requires a disc on the board to start an upgrade. Pay the harbour fee first. If no disc can then be released, an eligible medium-harbour disc can transfer. Its former harbour loses its points and stays unavailable to that player. Older saves cannot reconstruct earlier transfers. |

## Remaining differences and checks

- The component list and setup disagree on Romney cards and bonus tiles (pp. 2–4). The game uses 18 and 34 respectively. Individual hazard fees and bonus face frequencies remain estimates. The two-player start of three steps is inferred.
- One seat is a score challenge. The practice rival and other AI seats use their own policies. They do not implement the Sarah solo rules.
- Local exchanges are offered on the current turn. Online exchanges can occur out of turn. Required discards and card resolution are serialized. Some optional track benefits still advance automatically. End scoring finds the best allocation of optional objectives while respecting commitments.
- **Hint** works in local games. It reads your hand and public information. It cannot predict the next draw or whether someone else will end the game. The handbook also works in rooms. A room host needs the matching server version for rules changes.

Run `node --test` for rules and teaching checks, `node learning-check.cjs` for the interactions in Chrome, and `node delivery-benchmark.mjs --spread --start 100 --seeds 48` for 960 games against two or three AI players. The last command covers 480 fixed and 480 shuffled setups. In this sample the Hint seat took neither penalty above. This measures those two outcomes only. It cannot establish an optimal strategy or how quickly a first-time player learns.
