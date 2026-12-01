/**
 * The passive tree (design prototype): perks that belong to a ROLE, not to a named player. Whoever fills the role in your XI (the opener, the captain,
 * the keeper, the bowler in the death overs...) gets the benefit, so choosing who plays where is the build. Each branch is a ladder: `row` goes down,
 * `lane` is 0 to 2 across, and a perk can be taken when it is in row 0 or when any perk in `req` is already taken.
 * `kind`: s = small (1 point), n = notable (2), k = keystone (3, a big gain with a real cost).
 */
import type { Rule } from '../engine/perks'

export type NodeKind = 's' | 'n' | 'k'
/** What a perk does: match rules for the engine (`engine/perks.ts`), a boost to your team's fielding, and/or numbers the career code reads by name (`perkSum`). */
export interface Fx { rules?: Rule[]; field?: number; review?: number; k?: Record<string, number> }
export interface TreeNode { id: string; branch: string; row: number; lane: 0 | 1 | 2; name: string; kind: NodeKind; text: string; real?: string; req: string[]; fx: Fx }
export interface Branch { id: string; name: string; icon: string; color: string; who: string }

export const COST: Record<NodeKind, number> = { s: 1, n: 2, k: 3 }

export const BRANCHES: Branch[] = [
  { id: 'open', name: 'Openers', icon: '🏏', color: '#f87171', who: 'For the batsman who faces the new ball' },
  { id: 'fin', name: 'Finishers', icon: '💥', color: '#fb923c', who: 'Middle order and the last overs' },
  { id: 'pace', name: 'Pace', icon: '🔥', color: '#fbbf24', who: 'Fast and medium bowlers' },
  { id: 'spin', name: 'Spin', icon: '🌀', color: '#34d399', who: 'Off, leg and left-arm spin' },
  { id: 'keep', name: 'Gloves and field', icon: '🧤', color: '#22d3ee', who: 'Keepers and fielders' },
  { id: 'capt', name: 'Captain', icon: '👑', color: '#a78bfa', who: 'Leadership, reviews, tosses' },
  { id: 'new', name: 'Rookies', icon: '🌱', color: '#4ade80', who: 'Academy youth and new signings' },
  { id: 'vet', name: 'Veterans', icon: '🎖️', color: '#c4b5fd', who: 'Older players and long careers' },
  { id: 'club', name: 'Club and money', icon: '💰', color: '#facc15', who: 'Coins, youth, injuries' },
  { id: 'day', name: 'Matchday', icon: '🏟️', color: '#60a5fa', who: 'The whole team on the day' },
]

const n = (id: string, row: number, lane: 0 | 1 | 2, name: string, kind: NodeKind, text: string, fx: Fx, req: string[] = [], real?: string): TreeNode => ({ id, branch: id.split('.')[0], row, lane, name, kind, text, req, real, fx })
type A = Rule['add']
type C = NonNullable<Rule['if']>
const bat = (who: Rule['who'], add: A, f?: C): Rule => ({ side: 'bat', who, add, ...(f ? { if: f } : {}) })
const bowl = (who: Rule['who'], add: A, f?: C): Rule => ({ side: 'bowl', who, add, ...(f ? { if: f } : {}) })
const R = (...rules: Rule[]): Fx => ({ rules })
const K = (k: Record<string, number>): Fx => ({ k })

export const NODES: TreeNode[] = [
  // ---- Openers
  n('open.1', 0, 1, 'Opening batsman', 's', 'Your opening pair: +1 power and +1 technique in the powerplay.', R(bat('opener', { power: 1, technique: 1 }, { phase: ['powerplay'] }))),
  n('open.2', 1, 0, 'Aggressor', 'n', 'Openers: +2 power in the powerplay, but -1 technique.', R(bat('opener', { power: 2, technique: -1 }, { phase: ['powerplay'] })), ['open.1']),
  n('open.3', 1, 2, 'Steady start', 's', 'Openers: +1 temperament in the powerplay.', R(bat('opener', { temperament: 1 }, { phase: ['powerplay'] })), ['open.1']),
  n('open.4', 2, 0, 'Boundary hunter', 's', 'Openers: +1 power against pace.', R(bat('opener', { power: 1 }, { vsPace: true })), ['open.2']),
  n('open.5', 2, 1, 'Batting first', 'n', 'Openers: +1 technique and temperament in the first innings.', R(bat('opener', { technique: 1, temperament: 1 }, { inn: 'first' })), ['open.2', 'open.3'], 'Counts only in limited-overs matches.'),
  n('open.6', 2, 2, 'Chaser', 's', 'Openers: +1 power and temperament in the second innings (chasing).', R(bat('opener', { power: 1, temperament: 1 }, { inn: 'chase' })), ['open.3'], 'Counts only in limited-overs matches.'),
  n('open.7', 3, 1, 'Run machine', 'n', 'Openers: +1 running and +1 temperament.', R(bat('opener', { running: 1, temperament: 1 })), ['open.5']),
  n('open.8', 4, 0, 'Spin breaker', 's', 'Openers: +1 power against spin.', R(bat('opener', { power: 1 }, { vsSpin: true })), ['open.4', 'open.7']),
  n('open.9', 5, 1, 'Glass cannon', 'k', 'Openers: +3 power, but -2 technique.', R(bat('opener', { power: 3, technique: -2 })), ['open.7'], 'A big gain with a real cost: he scores faster and is out sooner.'),
  // ---- Finishers
  n('fin.1', 0, 1, 'Middle-order anchor', 's', 'Numbers 4 to 6: +1 technique and temperament in the middle overs.', R(bat('mid', { technique: 1, temperament: 1 }, { phase: ['middle'] }))),
  n('fin.2', 1, 0, 'Death hitter', 'n', 'Anyone batting in the death overs: +2 power.', R(bat('any', { power: 2 }, { phase: ['death'] })), ['fin.1']),
  n('fin.3', 1, 2, 'Pressure player', 's', 'Any batsman under pressure: +1 temperament.', R(bat('any', { temperament: 1 }, { pressure: true })), ['fin.1']),
  n('fin.4', 2, 0, 'Six machine', 's', 'Death overs against spin: +1 power.', R(bat('any', { power: 1 }, { phase: ['death'], vsSpin: true })), ['fin.2']),
  n('fin.5', 2, 1, 'Running hard', 's', 'Numbers 5 to 8: +1 running.', R(bat('low', { running: 1 })), ['fin.2', 'fin.3']),
  n('fin.6', 2, 2, 'Clutch', 'n', 'Chasing under pressure: +2 temperament and power.', R(bat('any', { temperament: 2, power: 2 }, { inn: 'chase', pressure: true })), ['fin.3']),
  n('fin.7', 3, 1, 'Lefty edge', 's', 'Left-handers: +1 technique and power.', R(bat('lefty', { technique: 1, power: 1 })), ['fin.5']),
  n('fin.8', 4, 1, 'Tail-ender', 's', 'Numbers 9 to 11: +2 technique.', R(bat('tail', { technique: 2 })), ['fin.7']),
  n('fin.9', 5, 1, 'All or nothing', 'k', 'Death overs: +4 power, -2 technique.', R(bat('any', { power: 4, technique: -2 }, { phase: ['death'] })), ['fin.4', 'fin.6'], 'More sixes, more wickets.'),
  // ---- Pace
  n('pace.1', 0, 1, 'New ball', 's', 'Pace bowlers: +1 variation in the powerplay.', R(bowl('pace', { variation: 1 }, { phase: ['powerplay'] }))),
  n('pace.2', 1, 0, 'Yorker king', 'n', 'Pace bowlers in the death overs: +1 accuracy and +1 variation.', R(bowl('pace', { accuracy: 1, variation: 1 }, { phase: ['death'] })), ['pace.1'], 'The game does not draw yorkers separately, so this makes the death overs harder for batsmen.'),
  n('pace.3', 1, 2, 'Short-ball hunter', 's', 'Pace bowlers: +1 variation against a new batsman.', R(bowl('pace', { variation: 1 }, { newBat: true })), ['pace.1'], 'Works on batsmen in their first balls, as the game has no separate short ball.'),
  n('pace.4', 2, 0, 'Death specialist', 's', 'Every bowler in the death overs: +1 accuracy.', R(bowl('any', { accuracy: 1 }, { phase: ['death'] })), ['pace.2']),
  n('pace.5', 2, 1, 'Bowling first', 'n', 'Pace bowlers: +1 variation in the first innings.', R(bowl('pace', { variation: 1 }, { inn: 'first' })), ['pace.2', 'pace.3'], 'Counts only in limited-overs matches.'),
  n('pace.6', 2, 2, 'Stamina', 's', 'Pace bowlers: +2 stamina, so spells hold up.', R(bowl('pace', { stamina: 2 })), ['pace.3']),
  n('pace.7', 3, 1, 'Swing and seam', 'n', 'Pace bowlers on a pitch that helps them: +1 variation.', R(bowl('pace', { variation: 1 }, { seam: true })), ['pace.5']),
  n('pace.8', 4, 1, 'Wicket-taker', 's', 'Pace bowlers against a set batsman: +1 variation.', R(bowl('pace', { variation: 1 }, { set: true })), ['pace.7']),
  n('pace.9', 5, 1, 'Fireball', 'k', 'Pace bowlers: +2 variation, but -2 stamina.', R(bowl('pace', { variation: 2, stamina: -2 })), ['pace.7'], 'Great in short spells.'),
  // ---- Spin
  n('spin.1', 0, 1, 'Slow and sly', 's', 'Spinners: +1 variation in the middle overs.', R(bowl('spin', { variation: 1 }, { phase: ['middle'] }))),
  n('spin.2', 1, 0, 'Turn master', 'n', 'Spinners on a pitch that turns: +2 variation.', R(bowl('spin', { variation: 2 }, { turn: true })), ['spin.1']),
  n('spin.3', 1, 2, 'Strangler', 's', 'Spinners: +1 accuracy in the middle overs.', R(bowl('spin', { accuracy: 1 }, { phase: ['middle'] })), ['spin.1']),
  n('spin.4', 2, 0, 'Googly', 's', 'Wrist spinners: +1 variation.', R(bowl('wrist', { variation: 1 })), ['spin.2']),
  n('spin.5', 2, 1, 'Flight', 'n', 'Spinners against a new batsman: +1 variation.', R(bowl('spin', { variation: 1 }, { newBat: true })), ['spin.2', 'spin.3']),
  n('spin.6', 2, 2, 'Powerplay spinner', 's', 'Spinners in the powerplay: +1 accuracy.', R(bowl('spin', { accuracy: 1 }, { phase: ['powerplay'] })), ['spin.3']),
  n('spin.7', 3, 1, 'Patience', 'n', 'Spinners: +1 stamina and +1 accuracy.', R(bowl('spin', { stamina: 1, accuracy: 1 })), ['spin.5']),
  n('spin.8', 4, 1, 'Left-arm wizard', 's', 'Left-arm bowlers: +1 variation.', R(bowl('leftarm', { variation: 1 })), ['spin.7']),
  n('spin.9', 5, 1, 'Web of spin', 'k', 'Spinners: +3 variation against a new batsman, but -2 against a set one.', R(bowl('spin', { variation: 3 }, { newBat: true }), bowl('spin', { variation: -2 }, { set: true })), ['spin.5']),
  // ---- Gloves and field
  n('keep.1', 0, 1, 'Safe hands', 's', 'Your team\'s fielding: +1.', { field: 1 }),
  n('keep.2', 1, 0, 'Stumper', 'n', 'Your team\'s fielding: +1.', { field: 1 }, ['keep.1'], 'The game rolls catches, run outs and stumpings together as fielding, so this lifts all of them.'),
  n('keep.3', 1, 2, 'Run-out hawk', 's', 'Your team\'s fielding: +1.', { field: 1 }, ['keep.1']),
  n('keep.4', 2, 0, 'Catching lessons', 's', 'Your team\'s fielding: +1.', { field: 1 }, ['keep.2']),
  n('keep.5', 2, 1, 'Boundary rider', 'n', 'Your team\'s fielding: +1.5.', { field: 1.5 }, ['keep.2', 'keep.3']),
  n('keep.6', 2, 2, 'Electric', 's', 'Your team\'s fielding: +1.', { field: 1 }, ['keep.3']),
  n('keep.7', 3, 1, 'Slip cordon', 'n', 'Your team\'s fielding: +1.5.', { field: 1.5 }, ['keep.5']),
  n('keep.8', 4, 1, 'Reflexes', 's', 'Your team\'s fielding: +1.', { field: 1 }, ['keep.7']),
  n('keep.9', 5, 1, 'Iron gloves', 'k', 'Your team\'s fielding: +3, but your keeper bats -2 on technique and power.', { field: 3, rules: [bat('keeper', { technique: -2, power: -2 })] }, ['keep.4', 'keep.7'], 'He almost never drops anything but scores less.'),
  // ---- Captain
  n('capt.1', 0, 1, 'Born leader', 's', 'The captain: +1 temperament.', R(bat('captain', { temperament: 1 }))),
  n('capt.2', 1, 0, 'Sharp reviews', 'n', 'Your reviews succeed 5 points more often.', { review: 0.05 }, ['capt.1'], 'Changes review results by a few per cent.'),
  n('capt.3', 1, 2, 'Reads the pitch', 's', 'Your batsmen: +1 technique on a pitch that seams or turns.', R(bat('any', { technique: 1 }, { seam: true }), bat('any', { technique: 1 }, { turn: true })), ['capt.1']),
  n('capt.4', 2, 0, 'Tactician', 's', 'Every bowler: +1 accuracy.', R(bowl('any', { accuracy: 1 })), ['capt.2']),
  n('capt.5', 2, 1, 'Leading by example', 'n', 'The captain: +1 technique and power with the bat, +1 accuracy and variation with the ball.', R(bat('captain', { technique: 1, power: 1 }), bowl('captain', { accuracy: 1, variation: 1 })), ['capt.2', 'capt.3']),
  n('capt.6', 2, 2, 'Calm under fire', 's', 'Your batsmen: +1 temperament while the captain plays.', R(bat('any', { temperament: 1 }, { needsCaptain: true })), ['capt.3']),
  n('capt.7', 3, 1, 'Inspiring', 'n', 'Your whole team: +1 to every rating while the captain plays.', R(bat('any', { all: 1 }, { needsCaptain: true }), bowl('any', { all: 1 }, { needsCaptain: true })), ['capt.5']),
  n('capt.8', 4, 1, 'Big-match captain', 's', 'Finals and knock-outs: the captain +2 temperament.', R(bat('captain', { temperament: 2 }, { big: true })), ['capt.7']),
  n('capt.9', 5, 1, 'The general', 'k', 'Your whole team: +1 to every rating while the captain plays, but the captain bats -1 technique.', R(bat('any', { all: 1 }, { needsCaptain: true }), bowl('any', { all: 1 }, { needsCaptain: true }), bat('captain', { technique: -1 })), ['capt.7'], 'The weight of leadership.'),
  // ---- Rookies: academy youth and players who have just joined
  n('new.1', 0, 1, 'Fresh legs', 's', 'Academy youth: train 10% faster with the coach.', K({ trainRookie: 0.1 })),
  n('new.2', 1, 0, 'Quick learners', 'n', 'Academy youth: match gains are 25% bigger.', K({ matchRookie: 0.25 }), ['new.1']),
  n('new.3', 1, 2, 'Settling in', 's', 'A new signing plays his first 5 matches with +1 to every rating.', R(bat('settling', { all: 1 }), bowl('settling', { all: 1 })), ['new.1'], 'Counts matches since he joined.'),
  n('new.4', 2, 0, 'Raw talent', 's', 'Scouting trips find prodigies a little more often (+3%).', K({ scoutProdigy: 3 }), ['new.2']),
  n('new.5', 2, 1, 'Mentor', 'n', 'Academy youth in your XI: +1 temperament while a veteran plays too.', R(bat('rookie', { temperament: 1 }, { needsVet: true })), ['new.2', 'new.3'], 'Needs a veteran (in the last two seasons of his career) and a youth in the same XI.'),
  n('new.6', 2, 2, 'Debut fire', 's', 'A player in his first match for you: +2 power and accuracy.', R(bat('debut', { power: 2 }), bowl('debut', { accuracy: 2 })), ['new.3']),
  n('new.7', 3, 1, 'Bright future', 'n', 'Academy youth in your XI: +1 technique.', R(bat('rookie', { technique: 1 })), ['new.5']),
  n('new.8', 4, 1, 'Cheap starts', 's', 'Young talents in the unsigned pool cost 15% less.', K({ youthCost: -0.15 }), ['new.7']),
  n('new.9', 5, 1, 'Golden generation', 'k', 'Academy youth: train twice as fast and gain 50% more in matches, but cost 30% more to sign.', K({ trainRookie: 1, matchRookie: 0.5, youthCost: 0.3 }), ['new.5'], 'A big boost for a youth-heavy team.'),
  // ---- Veterans: players in the last two seasons of their career
  n('vet.1', 0, 1, 'Experience', 's', 'Veterans: +1 temperament, and +1 accuracy with the ball.', R(bat('vet', { temperament: 1 }), bowl('vet', { accuracy: 1 }))),
  n('vet.2', 1, 0, 'Evergreen', 'n', 'Veterans lose one point less in each rating at the turn of the year.', K({ vetFade: 1 }), ['vet.1'], 'Softens the yearly slowdown of players in the last two seasons.'),
  n('vet.3', 1, 2, 'Big-match temperament', 's', 'Finals and knock-outs: veterans +1 temperament and accuracy.', R(bat('vet', { temperament: 1 }, { big: true }), bowl('vet', { accuracy: 1 }, { big: true })), ['vet.1']),
  n('vet.4', 2, 0, 'One more year', 's', 'A retiring veteran asks 20% less to stay on.', K({ extendCost: -0.2 }), ['vet.2']),
  n('vet.5', 2, 1, 'Wise head', 'n', 'Veterans under pressure: +1 technique and temperament.', R(bat('vet', { technique: 1, temperament: 1 }, { pressure: true })), ['vet.2', 'vet.3']),
  n('vet.6', 2, 2, 'Seen it all', 's', 'Veterans bowling in the second innings: +1 accuracy.', R(bowl('vet', { accuracy: 1 }, { inn: 'chase' })), ['vet.3']),
  n('vet.7', 3, 1, 'Old school', 'n', 'Veterans: +1 technique and power.', R(bat('vet', { technique: 1, power: 1 })), ['vet.5']),
  n('vet.8', 4, 1, 'Fit for life', 's', 'Veterans: +1 running, and +1 stamina with the ball.', R(bat('vet', { running: 1 }), bowl('vet', { stamina: 1 })), ['vet.7']),
  n('vet.9', 5, 1, 'Living legend', 'k', 'Your oldest player in the XI: +2 to every rating, but -4 running.', R(bat('oldest', { all: 2, running: -4 }), bowl('oldest', { all: 2 })), ['vet.5'], 'Great, but he cannot run.'),
  // ---- Club and money
  n('club.1', 0, 1, 'Frugal', 's', 'Buildings cost 5% less.', K({ build: -0.05 })),
  n('club.2', 1, 0, 'Sharp scouts', 'n', 'Scouting trips cost 20% less and find prodigies a little more often (+4%).', K({ scoutCost: -0.2, scoutProdigy: 4 }), ['club.1']),
  n('club.3', 1, 2, 'Good hands', 's', 'Training camps flop less and break through more.', K({ campLuck: 1 }), ['club.1']),
  n('club.4', 2, 0, 'Bigger academy', 's', 'The academy sets aside one more prospect (needs a youth academy).', K({ academy: 1 }), ['club.2']),
  n('club.5', 2, 1, 'Sponsors', 'n', 'Year-end earnings +5%.', K({ income: 0.05 }), ['club.2', 'club.3']),
  n('club.6', 2, 2, 'Patient lessons', 's', 'Lessons go badly less often.', K({ lessonLuck: 1 }), ['club.3']),
  n('club.7', 3, 1, 'Physio team', 'n', 'One more physio place on the squad page.', K({ physio: 1 }), ['club.5']),
  n('club.8', 4, 1, 'Negotiator', 's', 'Releasing a player pays 75% back instead of 70%.', K({ refund: 0.05 }), ['club.7']),
  n('club.9', 5, 1, 'Moneyball', 'k', 'Wages -10%, but you cannot build a stadium.', K({ wages: -0.1, noStadium: 1 }), ['club.5'], 'More coins, less pride.'),
  // ---- Matchday
  n('day.1', 0, 1, 'Home comforts', 's', 'Home games: every rating +1.', R(bat('any', { all: 1 }, { home: true }), bowl('any', { all: 1 }, { home: true }))),
  n('day.2', 1, 0, 'Winning habit', 'n', 'After 3 wins in a row: every rating +1.', R(bat('any', { all: 1 }, { streak: true }), bowl('any', { all: 1 }, { streak: true })), ['day.1']),
  n('day.3', 1, 2, 'Fast starters', 's', 'Powerplay: every rating +1.', R(bat('any', { all: 1 }, { phase: ['powerplay'] }), bowl('any', { all: 1 }, { phase: ['powerplay'] })), ['day.1']),
  n('day.4', 2, 0, 'Strong boost', 's', 'Boost tokens are 10% stronger (1.6 times).', K({ boost: 0.1 }), ['day.2']),
  n('day.5', 2, 1, 'Last-over nerves', 'n', 'Batsmen in the death overs: +1 temperament.', R(bat('any', { temperament: 1 }, { phase: ['death'] })), ['day.2', 'day.3']),
  n('day.6', 2, 2, 'Fitness', 's', 'Every bowler: +1 stamina.', R(bowl('any', { stamina: 1 })), ['day.3']),
  n('day.7', 3, 1, 'Crowd favourite', 'n', 'Home games: every rating +1 more.', R(bat('any', { all: 1 }, { home: true }), bowl('any', { all: 1 }, { home: true })), ['day.5']),
  n('day.8', 4, 1, 'Ice cold', 's', 'Chasing in the death overs: +1 temperament.', R(bat('any', { temperament: 1 }, { inn: 'chase', phase: ['death'] })), ['day.7']),
  n('day.9', 5, 1, 'All in', 'k', 'Boost tokens are 40% stronger (1.9 times), but bought tokens cost double.', K({ boost: 0.4, boostPrice: 1 }), ['day.5'], 'A token wins you a match, if you can afford it.'),

  // ==== Second stage: every ladder goes twice as deep, for a build that really commits to one identity ====

  // ---- Openers, second stage: anchor the innings and cash in once set
  n('open.10', 6, 1, 'Settled for good', 's', 'Openers: +1 technique and temperament once set (20 balls or more).', R(bat('opener', { technique: 1, temperament: 1 }, { set: true })), ['open.9']),
  n('open.11', 7, 0, 'Flat-track bully', 'n', 'Openers: +2 power against pace in the powerplay, but -1 technique against spin.', R(bat('opener', { power: 2 }, { phase: ['powerplay'], vsPace: true }), bat('opener', { technique: -1 }, { vsSpin: true })), ['open.10']),
  n('open.12', 7, 2, 'Blunting the new ball', 'n', 'Openers: +2 technique against pace in the powerplay.', R(bat('opener', { technique: 2 }, { phase: ['powerplay'], vsPace: true })), ['open.10']),
  n('open.13', 8, 0, 'Powerplay predator', 's', 'Openers: +1 power and running in the powerplay.', R(bat('opener', { power: 1, running: 1 }, { phase: ['powerplay'] })), ['open.11']),
  n('open.14', 8, 1, 'Foundation', 'n', 'Openers: +1 to every rating once set.', R(bat('opener', { all: 1 }, { set: true })), ['open.11', 'open.12']),
  n('open.15', 8, 2, 'Resolute', 's', 'Openers: +1 temperament against spin in the powerplay.', R(bat('opener', { temperament: 1 }, { phase: ['powerplay'], vsSpin: true })), ['open.12']),
  n('open.16', 9, 1, 'Platform', 'n', 'Openers: +2 temperament once set, while chasing.', R(bat('opener', { temperament: 2 }, { inn: 'chase', set: true })), ['open.14']),
  n('open.17', 10, 0, 'No fear', 's', 'Openers: +1 power under pressure.', R(bat('opener', { power: 1 }, { pressure: true })), ['open.13', 'open.16']),
  n('open.18', 11, 1, 'Carry the bat', 'k', 'Openers: +2 to every rating once set, but -2 temperament before then.', R(bat('opener', { all: 2 }, { set: true }), bat('opener', { temperament: -2 }, { newBat: true })), ['open.16'], 'He can throw his wicket away early, or bat right through.'),

  // ---- Finishers, second stage: the chase lives or dies with them
  n('fin.10', 6, 1, 'Finisher’s eye', 's', 'Anyone batting in the death overs: +1 temperament.', R(bat('any', { temperament: 1 }, { phase: ['death'] })), ['fin.9']),
  n('fin.11', 7, 0, 'Big hitter', 'n', 'Death overs against pace: +2 power.', R(bat('any', { power: 2 }, { phase: ['death'], vsPace: true })), ['fin.10']),
  n('fin.12', 7, 2, 'Calm finish', 'n', 'Death overs under pressure: +2 temperament.', R(bat('any', { temperament: 2 }, { phase: ['death'], pressure: true })), ['fin.10']),
  n('fin.13', 8, 0, 'Lofted and gone', 's', 'Death overs against spin: +2 power.', R(bat('any', { power: 2 }, { phase: ['death'], vsSpin: true })), ['fin.11']),
  n('fin.14', 8, 1, 'Finisher’s nerve', 'n', 'Chasing in the death overs: +2 temperament and +1 power.', R(bat('any', { temperament: 2, power: 1 }, { inn: 'chase', phase: ['death'] })), ['fin.11', 'fin.12']),
  n('fin.15', 8, 2, 'Last stand', 's', 'Numbers 5 to 8 under pressure: +1 temperament and running.', R(bat('low', { temperament: 1, running: 1 }, { pressure: true })), ['fin.12']),
  n('fin.16', 9, 1, 'Ice in his veins', 'n', 'Chasing in the death overs under pressure: +2 to every rating.', R(bat('any', { all: 2 }, { inn: 'chase', phase: ['death'], pressure: true })), ['fin.14']),
  n('fin.17', 10, 0, 'Six or bust', 's', 'Death overs: +1 power, -1 technique.', R(bat('any', { power: 1, technique: -1 }, { phase: ['death'] })), ['fin.13', 'fin.16']),
  n('fin.18', 11, 1, 'Finish the job', 'k', 'Chasing in the death overs: +4 power and temperament, but -3 technique.', R(bat('any', { power: 4, temperament: 4, technique: -3 }, { inn: 'chase', phase: ['death'] })), ['fin.16'], 'Everything on the bat, nothing held back.'),

  // ---- Pace, second stage: build a whole attack around it
  n('pace.10', 6, 1, 'Hostile', 's', 'Pace bowlers under pressure: +1 variation.', R(bowl('pace', { variation: 1 }, { pressure: true })), ['pace.9']),
  n('pace.11', 7, 0, 'Enforcer', 'n', 'Pace bowlers against a new batsman: +2 accuracy.', R(bowl('pace', { accuracy: 2 }, { newBat: true })), ['pace.10']),
  n('pace.12', 7, 2, 'Seam movement', 'n', 'Pace bowlers on a pitch that seams: +2 variation.', R(bowl('pace', { variation: 2 }, { seam: true })), ['pace.10']),
  n('pace.13', 8, 0, 'No room to breathe', 's', 'Pace bowlers against a new batsman: +1 variation more.', R(bowl('pace', { variation: 1 }, { newBat: true })), ['pace.11']),
  n('pace.14', 8, 1, 'Pace battery', 'n', 'Needs two or more pace bowlers in the XI: every pace bowler +1 accuracy and variation.', R(bowl('pace', { accuracy: 1, variation: 1 }, { needsPacePair: true })), ['pace.11', 'pace.12'], 'Built for a team that opens and closes with pace.'),
  n('pace.15', 8, 2, 'Reverse swing', 's', 'Pace bowlers in the death overs on a pitch that seams: +1 variation.', R(bowl('pace', { variation: 1 }, { phase: ['death'], seam: true })), ['pace.12']),
  n('pace.16', 9, 1, 'Pace barrage', 'n', 'Needs two or more pace bowlers: +1 accuracy and variation in the powerplay too.', R(bowl('pace', { accuracy: 1, variation: 1 }, { needsPacePair: true, phase: ['powerplay'] })), ['pace.14']),
  n('pace.17', 10, 0, 'Express', 's', 'Pace bowlers: +1 variation against a set batsman.', R(bowl('pace', { variation: 1 }, { set: true })), ['pace.13', 'pace.16']),
  n('pace.18', 11, 1, 'Barrage', 'k', 'Needs two or more pace bowlers: every pace bowler +3 variation, but -2 stamina.', R(bowl('pace', { variation: 3, stamina: -2 }, { needsPacePair: true })), ['pace.16'], 'A battery of quicks who tire fast and strike hard.'),

  // ---- Spin, second stage: a real spin-twin attack
  n('spin.10', 6, 1, 'Patient build-up', 's', 'Spinners under pressure: +1 accuracy.', R(bowl('spin', { accuracy: 1 }, { pressure: true })), ['spin.9']),
  n('spin.11', 7, 0, 'Carrom and drift', 'n', 'Wrist spinners on a turning pitch: +2 variation.', R(bowl('wrist', { variation: 2 }, { turn: true })), ['spin.10']),
  n('spin.12', 7, 2, 'Loop and dip', 'n', 'Spinners against a set batsman: +2 accuracy.', R(bowl('spin', { accuracy: 2 }, { set: true })), ['spin.10']),
  n('spin.13', 8, 0, 'Sharp turn', 's', 'Wrist spinners on a turning pitch: +1 variation more.', R(bowl('wrist', { variation: 1 }, { turn: true })), ['spin.11']),
  n('spin.14', 8, 1, 'Spin twins', 'n', 'Needs two or more spinners in the XI: every spinner +1 accuracy and variation.', R(bowl('spin', { accuracy: 1, variation: 1 }, { needsSpinPair: true })), ['spin.11', 'spin.12'], 'Built for a team that bowls spin from both ends.'),
  n('spin.15', 8, 2, 'Control', 's', 'Spinners in the middle overs against a set batsman: +1 accuracy.', R(bowl('spin', { accuracy: 1 }, { phase: ['middle'], set: true })), ['spin.12']),
  n('spin.16', 9, 1, 'Double trouble', 'n', 'Needs two or more spinners: +1 accuracy and variation against a new batsman too.', R(bowl('spin', { accuracy: 1, variation: 1 }, { needsSpinPair: true, newBat: true })), ['spin.14']),
  n('spin.17', 10, 0, 'Drift and dip', 's', 'Left-arm bowlers on a turning pitch: +1 variation.', R(bowl('leftarm', { variation: 1 }, { turn: true })), ['spin.13', 'spin.16']),
  n('spin.18', 11, 1, 'Web of spin twins', 'k', 'Needs two or more spinners: every spinner +3 variation against a new batsman, -2 against a set one.', R(bowl('spin', { variation: 3 }, { needsSpinPair: true, newBat: true }), bowl('spin', { variation: -2 }, { needsSpinPair: true, set: true })), ['spin.16']),

  // ---- Gloves and field, second stage: more of the same, further
  n('keep.10', 6, 1, 'Safe pair', 's', 'Your team’s fielding: +1.', { field: 1 }, ['keep.9']),
  n('keep.11', 7, 0, 'Diving stops', 'n', 'Your team’s fielding: +1.5.', { field: 1.5 }, ['keep.10']),
  n('keep.12', 7, 2, 'Athletic', 'n', 'Your team’s fielding: +1.5.', { field: 1.5 }, ['keep.10']),
  n('keep.13', 8, 0, 'Anticipation', 's', 'Your team’s fielding: +1.', { field: 1 }, ['keep.11']),
  n('keep.14', 8, 1, 'Cordon of steel', 'n', 'Your team’s fielding: +2.', { field: 2 }, ['keep.11', 'keep.12']),
  n('keep.15', 8, 2, 'Quick hands', 's', 'Your team’s fielding: +1.', { field: 1 }, ['keep.12']),
  n('keep.16', 9, 1, 'Never misses', 'n', 'Your team’s fielding: +2.', { field: 2 }, ['keep.14']),
  n('keep.17', 10, 0, 'Vacuum hands', 's', 'Your team’s fielding: +1.', { field: 1 }, ['keep.13', 'keep.16']),
  n('keep.18', 11, 1, 'Perfection', 'k', 'Your team’s fielding: +4, but your keeper’s running is -2.', { field: 4, rules: [bat('keeper', { running: -2 })] }, ['keep.16'], 'He almost never drops anything, but he is not quick between the wickets.'),

  // ---- Captain, second stage: the team is built around him
  n('capt.10', 6, 1, 'Field general', 's', 'Every bowler: +1 accuracy more while the captain plays.', R(bowl('any', { accuracy: 1 }, { needsCaptain: true })), ['capt.9']),
  n('capt.11', 7, 0, 'Reviews master', 'n', 'Your reviews succeed 5 points more often still.', { review: 0.05 }, ['capt.10']),
  n('capt.12', 7, 2, 'Steady hand', 'n', 'The captain under pressure: +1 temperament and technique.', R(bat('captain', { temperament: 1, technique: 1 }, { pressure: true })), ['capt.10']),
  n('capt.13', 8, 0, 'Sharp eye', 's', 'Your reviews succeed 3 points more often still.', { review: 0.03 }, ['capt.11']),
  n('capt.14', 8, 1, 'Leads from the front', 'n', 'The captain in a final or knock-out: +2 power and temperament.', R(bat('captain', { power: 2, temperament: 2 }, { big: true })), ['capt.11', 'capt.12']),
  n('capt.15', 8, 2, 'Reads the conditions', 's', 'Your batsmen, while the captain plays: +1 technique on a pitch that seams or turns.', R(bat('any', { technique: 1 }, { seam: true, needsCaptain: true }), bat('any', { technique: 1 }, { turn: true, needsCaptain: true })), ['capt.12']),
  n('capt.16', 9, 1, 'Unshakeable', 'n', 'Your batsmen in a final, while the captain plays: +1 temperament.', R(bat('any', { temperament: 1 }, { needsCaptain: true, big: true })), ['capt.14']),
  n('capt.17', 10, 0, 'Tour de force', 's', 'The captain in a final or knock-out: +1 to every rating.', R(bat('captain', { all: 1 }, { big: true }), bowl('captain', { all: 1 }, { big: true })), ['capt.13', 'capt.16']),
  n('capt.18', 11, 1, 'Captain’s armband', 'k', 'Your whole team: +2 to every rating while the captain plays, but the captain’s running is -2.', R(bat('any', { all: 2 }, { needsCaptain: true }), bowl('any', { all: 2 }, { needsCaptain: true }), bat('captain', { running: -2 })), ['capt.16'], 'He carries the team, and feels every step of it.'),

  // ---- Rookies, second stage: the whole academy pipeline, faster
  n('new.10', 6, 1, 'Quick study', 's', 'Academy youth: train 15% faster with the coach still.', K({ trainRookie: 0.15 }), ['new.9']),
  n('new.11', 7, 0, 'Natural talent', 'n', 'Academy youth: match gains are 35% bigger still.', K({ matchRookie: 0.35 }), ['new.10']),
  n('new.12', 7, 2, 'Eye for talent', 'n', 'Scouting trips find prodigies a little more often still (+5%).', K({ scoutProdigy: 5 }), ['new.10']),
  n('new.13', 8, 0, 'Settled quickly', 's', 'A new signing’s first 5 matches: +1 more to every rating.', R(bat('settling', { all: 1 }), bowl('settling', { all: 1 })), ['new.11']),
  n('new.14', 8, 1, 'Prodigy pipeline', 'n', 'Scouting trips find prodigies more often still (+4%), and young talents cost 10% less.', K({ scoutProdigy: 4, youthCost: -0.1 }), ['new.11', 'new.12']),
  n('new.15', 8, 2, 'Bargain hunters', 's', 'Young talents in the unsigned pool cost 10% less still.', K({ youthCost: -0.1 }), ['new.12']),
  n('new.16', 9, 1, 'Fast tracked', 'n', 'Academy youth in your XI: +1 power with the bat, +1 accuracy with the ball.', R(bat('rookie', { power: 1 }), bowl('rookie', { accuracy: 1 })), ['new.14']),
  n('new.17', 10, 0, 'First impressions', 's', 'A player in his first match for you: +1 more power and accuracy.', R(bat('debut', { power: 1 }), bowl('debut', { accuracy: 1 })), ['new.13', 'new.16']),
  n('new.18', 11, 1, 'Once in a generation', 'k', 'Academy youth: train three times as fast and gain 75% more in matches, but cost 50% more to sign.', K({ trainRookie: 2, matchRookie: 0.75, youthCost: 0.5 }), ['new.16'], 'A youth-only team’s dream, at a real price.'),

  // ---- Veterans, second stage: the old guard, pushed further
  n('vet.10', 6, 1, 'Old habits', 's', 'Veterans: +1 technique.', R(bat('vet', { technique: 1 })), ['vet.9']),
  n('vet.11', 7, 0, 'Final flourish', 'n', 'Veterans in a final or knock-out: +2 power and temperament.', R(bat('vet', { power: 2, temperament: 2 }, { big: true })), ['vet.10']),
  n('vet.12', 7, 2, 'Coaching wisdom', 'n', 'A squad with a veteran in it: the coach works the academy youth 10% faster.', K({ trainRookie: 0.1 }), ['vet.10'], 'An elder statesman’s example rubs off on the kids.'),
  n('vet.13', 8, 0, 'Battle-hardened', 's', 'Veterans under pressure: +1 power.', R(bat('vet', { power: 1 }, { pressure: true })), ['vet.11']),
  n('vet.14', 8, 1, 'Elder statesman', 'n', 'Veterans, while the captain also plays: +1 to every rating.', R(bat('vet', { all: 1 }, { needsCaptain: true }), bowl('vet', { all: 1 }, { needsCaptain: true })), ['vet.11', 'vet.12']),
  n('vet.15', 8, 2, 'Contract wisdom', 's', 'A retiring veteran asks 10% less to stay on, still.', K({ extendCost: -0.1 }), ['vet.12']),
  n('vet.16', 9, 1, 'Unbreakable', 'n', 'Veterans under pressure: +2 temperament with the bat, +2 accuracy with the ball.', R(bat('vet', { temperament: 2 }, { pressure: true }), bowl('vet', { accuracy: 2 }, { pressure: true })), ['vet.14']),
  n('vet.17', 10, 0, 'Nothing left to prove', 's', 'Veterans in a final: +1 more temperament, +1 more accuracy.', R(bat('vet', { temperament: 1 }, { big: true }), bowl('vet', { accuracy: 1 }, { big: true })), ['vet.13', 'vet.16']),
  n('vet.18', 11, 1, 'One last dance', 'k', 'Your oldest player: +4 to every rating under pressure, but his running is -3 all the time.', R(bat('oldest', { all: 4 }, { pressure: true }), bowl('oldest', { all: 4 }, { pressure: true }), bat('oldest', { running: -3 })), ['vet.16'], 'One more big moment in him, if his legs can get there.'),

  // ---- Club and money, second stage: a deeper war chest
  n('club.10', 6, 1, 'Shrewd', 's', 'Buildings cost 5% less, still.', K({ build: -0.05 }), ['club.9']),
  n('club.11', 7, 0, 'Trusted scouts', 'n', 'Scouting trips cost 15% less still, and find prodigies a little more often (+3%).', K({ scoutCost: -0.15, scoutProdigy: 3 }), ['club.10']),
  n('club.12', 7, 2, 'Lucky charms', 'n', 'Training camps and lessons both go badly less often.', K({ campLuck: 1, lessonLuck: 1 }), ['club.10']),
  n('club.13', 8, 0, 'Wider net', 's', 'The academy sets aside one more prospect still (needs a youth academy).', K({ academy: 1 }), ['club.11']),
  n('club.14', 8, 1, 'Blue-chip sponsors', 'n', 'Year-end earnings +6% more.', K({ income: 0.06 }), ['club.11', 'club.12']),
  n('club.15', 8, 2, 'Smooth negotiators', 's', 'Releasing a player pays 5% more back, still.', K({ refund: 0.05 }), ['club.12']),
  n('club.16', 9, 1, 'Boardroom backing', 'n', 'Year-end earnings +5% more, and buildings cost 5% less still.', K({ income: 0.05, build: -0.05 }), ['club.14']),
  n('club.17', 10, 0, 'Medical investment', 's', 'One more physio place on the squad page, still.', K({ physio: 1 }), ['club.13', 'club.16']),
  n('club.18', 11, 1, 'Boom or bust', 'k', 'Year-end earnings +15%, but buildings cost 10% more.', K({ income: 0.15, build: 0.1 }), ['club.16'], 'A club built to grow fast, not to build cheap.'),

  // ---- Matchday, second stage: every edge, stacked
  n('day.10', 6, 1, 'Settled in', 's', 'Home games: every rating +1 more.', R(bat('any', { all: 1 }, { home: true }), bowl('any', { all: 1 }, { home: true })), ['day.9']),
  n('day.11', 7, 0, 'Unstoppable', 'n', 'After 3 wins in a row: every rating +1 more.', R(bat('any', { all: 1 }, { streak: true }), bowl('any', { all: 1 }, { streak: true })), ['day.10']),
  n('day.12', 7, 2, 'Flying starts', 'n', 'Powerplay: every rating +1 more.', R(bat('any', { all: 1 }, { phase: ['powerplay'] }), bowl('any', { all: 1 }, { phase: ['powerplay'] })), ['day.10']),
  n('day.13', 8, 0, 'Momentum', 's', 'After 3 wins in a row, in the death overs: every rating +1.', R(bat('any', { all: 1 }, { streak: true, phase: ['death'] }), bowl('any', { all: 1 }, { streak: true, phase: ['death'] })), ['day.11']),
  n('day.14', 8, 1, 'Home advantage', 'n', 'Home games in a final or knock-out: every rating +2.', R(bat('any', { all: 2 }, { home: true, big: true }), bowl('any', { all: 2 }, { home: true, big: true })), ['day.11', 'day.12']),
  n('day.15', 8, 2, 'Clinical start', 's', 'Powerplay under pressure: every rating +1.', R(bat('any', { all: 1 }, { phase: ['powerplay'], pressure: true }), bowl('any', { all: 1 }, { phase: ['powerplay'], pressure: true })), ['day.12']),
  n('day.16', 9, 1, 'Fortress', 'n', 'Home games: every rating +1 more, still.', R(bat('any', { all: 1 }, { home: true }), bowl('any', { all: 1 }, { home: true })), ['day.14']),
  n('day.17', 10, 0, 'Extra gear', 's', 'Boost tokens are 10% stronger, still.', K({ boost: 0.1 }), ['day.13', 'day.16']),
  n('day.18', 11, 1, 'Nothing to lose', 'k', 'Boost tokens are 60% stronger (2.1 times) in total.', K({ boost: 0.6 }), ['day.16'], 'Stacks with the cost from All In: a huge token, if you can afford one.'),
]

export const NODE_BY_ID = new Map(NODES.map((x) => [x.id, x]))
export const MAX_LEVEL = 60
/** Levels that grant an extra point. */
export const BONUS_LEVELS = [10, 20, 30, 40, 50, 60]
/**
 * Bumped whenever the shape of the tree itself changes (nodes added, removed or renumbered), not when a player just
 * takes different perks. `season/level.ts`'s `ensureTreeVersion` resets anyone still on an older version for free
 * the next time their career loads, since their old node ids may no longer mean the same thing.
 */
export const TREE_VERSION = 2
/** Doubled alongside the tree itself (every ladder went from 9 to 18 nodes): a level-60 build now has 132 points, not 66. */
export const pointsAt = (level: number): number => 2 * (level + BONUS_LEVELS.filter((b) => level >= b).length)
export const xpFor = (level: number): number => 40 + 6 * level

/** Can this perk be taken now? */
export function canTake(node: TreeNode, taken: ReadonlySet<string>): boolean {
  return !taken.has(node.id) && (node.row === 0 || node.req.some((r) => taken.has(r)))
}

/**
 * Every vague word a perk or a match rule uses, with the exact number behind it, so nothing is left to a feeling.
 * Shown as a "What these words mean" sheet from the tree page. Keep this the one place these numbers are written
 * down in plain words — if a constant here changes, update the number in this list too.
 */
export interface GlossaryTerm { term: string; def: string }
export const TERM_GLOSSARY: GlossaryTerm[] = [
  { term: 'Youth / rookie / academy', def: 'Any player from the youth pool, an academy graduate, or anyone else with a hidden potential rating — rated below 90 overall. Once he reaches 90 he grows at the same rate as everyone else.' },
  { term: 'Veteran', def: 'A player with 2 seasons or fewer left in his career, for perks. (On the Market page, "veteran" just means "not from the youth pool" — a different, looser use of the word for scouting trips only.)' },
  { term: 'Settling in', def: "His first 5 matches since joining your squad." },
  { term: 'Debut', def: 'His very first match for you.' },
  { term: 'Oldest', def: 'The player in your XI with the fewest seasons left in his career.' },
  { term: 'A set batsman', def: '20 balls faced or more, this innings.' },
  { term: 'A new batsman', def: 'Fewer than 12 balls faced, this innings.' },
  { term: 'Under pressure', def: 'The required run rate is 50% above par, or 2 or more wickets have fallen in the last 2 overs.' },
  { term: 'On a streak', def: 'Your side has won its last 3 matches.' },
  { term: 'A big match', def: 'A final or another knockout match.' },
  { term: 'A home game', def: 'The fixture is played at your ground.' },
  { term: 'A turning or seaming pitch', def: "The pitch's spin or pace-help figure is a quarter or more." },
  { term: 'Pace battery / Spin twins', def: '2 or more bowlers of that kind in your XI.' },
  { term: 'Crowd-pleasing (match pay)', def: 'A bigger winning margin, a faster finish (more balls to spare), or more boundaries, each add a little more to the win bonus.' },
  { term: 'Struggling (match pay)', def: 'Win rate under 45% so far this season: your base match-day pay gets a little bigger, scaled by difficulty.' },
  { term: 'Free to spend', def: 'Your purse, minus next year’s projected wage bill — that reserve is set aside automatically so spending never risks next season’s wages.' },
]
