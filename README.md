# Retro Bowl Modded

A fan made version of Retro Bowl with a built in mod menu.
> [!NOTE]
> If you fork this repository, please consider giving it a star! It helps support the project. Thank you!

## Features

- In game mod menu
- [QB career mode](#qb-career-mode): college, the draft and the NFL
- Coaching credits editor
- Salary cap editor
- Fans editor
- Roster limit control
- Draft picks for all rounds
- Facilities max / reset
- Export and import saves as JSON
- Optional starter save on first launch
- Unlocked full version / no nag walls in the web build

## Preview

![Retro Bowl Modded Preview](img/preview.png)

## Controls

- Click **MOD MENU** to open the mod menu
- **X** closes it
- **/** hides or shows the entire mod menu (and the QB CAREER button)
- Apply a value, then the game reloads so changes stick

## QB career mode

Click **QB CAREER** (under **MOD MENU**) and create a quarterback.

1. **Commit** to a college. Your recruit star rating and style decide your starting ratings and which schools make offers.
2. **Win the job** in fall camp with three drills and a scrimmage. A low overall can mean starting as a backup.
3. **Plan each week**: classes, film, passing, weights, running, rest and media. Grades matter. A GPA under 2.0 makes you ineligible.
4. **Play 3 or 4 college seasons** with depth chart battles, exams, the transfer portal, bowls and a playoff.
5. **Go to the draft**: mock drafts and projections, a combine, team interviews and draft day.
6. **Live the NFL career**: camp battles, 18 week seasons, playoffs, training, free agency, trades and retirement.

Each game can be simulated or played in the real Retro Bowl engine with your quarterback. **Auto sim ahead** skips through quiet weeks.

Good to know:

- Your coaching save is backed up before a career game and restored afterwards. The page reloads after each career game.
- In played games, teammates are generated for that game and injuries are off. Mod menu changes still apply.
- The back arrow on the pre game screen abandons a game with nothing recorded.
- The career is stored in this browser under `jaxqb_career_v1`, and the mod menu export includes it.

## Starter save

On first visit you can load `saves/starter.json`, a pre built save with high credits, salary, facilities, and roster content.


> [!WARNING]
> **UNOFFICIAL FAN PROJECT**
>
> Retro Bowl is owned and developed by **New Star Games**.
> This is an unofficial fan made project and is **not affiliated with,
> endorsed by, or sponsored by New Star Games**.
>
> All Retro Bowl trademarks, copyrights, and other intellectual property
> remain with their respective owners.
> please dont sue me

## Contributing

Contributions are welcome. Before submitting changes, please read the project's [Contributing Guidelines](CONTRIBUTING.md).

The contributing guidelines cover the expected project structure, UI standards, save data handling, development setup, pull requests, and issue reporting.

## License

The original code and modifications in this repository are licensed under the [MIT License](LICENSE), unless otherwise stated.

The MIT License applies only to material that is actually covered by that license. It does not grant rights to third party trademarks, copyrighted material, game assets, or other intellectual property belonging to their respective owners.

See [LICENSE](LICENSE) for the full license text.
