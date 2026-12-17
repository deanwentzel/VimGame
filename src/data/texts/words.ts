// Prose sources (spec §19): ≥1000 common English words, ≥300 programming words for identifiers,
// ≥100 original sentences.

const common = `the of and to a in is you that it he was for on are as with his they i at be this have from or one had by word but not what all were we when your can said there use an each which she do how their if will up other about out many then them these so some her would make like him into time has look two more write go see number no way could people my than first water been call who oil its now find long down day did get come made may part
over new sound take only little work know place year live me back give most very after thing our just name good sentence man think say great where help through much before line right too mean old any same tell boy follow came want show also around form three small set put end does another well large must big even such because turn here why ask went men read need land different home us move try kind hand picture again change off play spell air away animal house point page letter mother answer found study still learn should america world high every near add food between own below country plant last school father keep tree never start city earth eye light thought head under story saw left few while along might close something seem next hard open example begin life always those both paper together got group often run important until children side feet car mile night walk white sea began grow took river four carry state once book hear stop without second late miss idea enough eat face watch far real almost let above girl sometimes mountain cut young talk soon list song being leave family body music color stand sun question fish area mark dog horse birds problem complete room knew since ever piece told usually friends easy heard order red door sure become top ship across today during short better best however low hours black products happened whole measure remember early waves reached listen wind rock space covered fast several hold himself toward five step morning passed vowel true hundred against pattern numeral table north slowly money map farm pulled draw voice seen cold cried plan notice south sing war ground fall king town unit figure certain field travel wood fire upon done english road half ten fly gave box finally wait correct oh quickly person became shown minutes strong verb stars front feel fact inches street decided contain course surface produce building ocean class note nothing rest carefully scientists inside wheels stay green known island week less machine base ago stood plane system behind ran round boat game force brought understand warm common bring explain dry though language shape deep thousands yes clear equation yet government filled heat full hot check object am rule among noun power cannot able six size dark ball material special heavy fine pair circle include built can't matter square syllables perhaps bill felt suddenly test direction center farmers ready anything divided general energy subject europe moon region return believe dance members picked simple cells paint mind love cause rain exercise eggs train blue wish drop developed window difference distance heart sit sum summer wall forest probably legs sat main winter wide written length reason kept interest arms brother race present beautiful store job edge past sign record finished discovered wild happy beside gone sky glass million west lay weather root instruments meet third months paragraph raised represent soft whether clothes flowers shall teacher held describe drive cross speak solve appear metal son either ice sleep village factors result jumped snow ride care floor hill pushed baby buy century outside everything tall already instead phrase soil bed copy free hope spring case laughed nation quite type themselves temperature bright lead everyone method section lake consonant within dictionary hair age amount scale pounds although per broken moment tiny possible gold milk quiet natural lot stone act build middle speed count cat someone sail rolled bear wonder smiled angle fraction africa killed melody bottom trip hole poor let's fight surprise french died beat exactly remain dress iron couldn't fingers row least catch climbed wrote shouted continued itself else plains gas england burning design joined foot law ears grass you're grew skin valley cents key president brown trouble cool cloud lost sent symbols wear bad save experiment engine alone drawing east pay single touch information express mouth yard equal decimal yourself control practice report straight rise statement stick party seeds suppose woman coast bank period wire choose clean visit bit whose received garden please strange caught fell team god captain direct ring serve child desert increase history cost maybe business separate break uncle hunting flow lady students human art feeling supply corner electric insects crops tone hit sand doctor provide thus won't cook bones tail board modern compound mine wasn't fit addition belong safe soldiers guess silent trade rather compare crowd poem enjoy elements indicate except expect flat seven interesting sense string blow famous value wings movement pole exciting branches thick blood lie spot bell fun loud consider suggested thin position entered fruit tied rich dollars send sight chief japanese stream planets rhythm eight science major observe tube necessary weight meat lifted process army hat property particular swim terms current park sell shoulder industry wash block spread cattle wife sharp company radio we'll action capital factories settled yellow isn't southern truck fair printed wouldn't ahead chance born level triangle molecules france repeated column western church sister oxygen plural various agreed opposite wrong chart prepared pretty solution fresh shop suffix especially shoes actually nose afraid dead sugar adjective fig office huge gun similar death score forward stretched experience rose allow fear workers washington greek women bought led march northern create british difficult match win doesn't steel total deal determine evening hoped nor rope cotton apple details entire corn substances smell tools conditions cows track arrived located sir seat division effect underline view kitchen window minute basket ladder pencil blanket bottle candle castle coffee cookie engineer flavor holiday journey kettle lemon market pillow planet puzzle rabbit ribbon shadow silver ticket tomato tunnel velvet wallet whistle`;

const programming = `user account profile session token auth login logout password email name id key value item list array map set queue stack tree node graph edge vertex path route router request response handler controller service model view component state store reducer action event listener callback promise future task job worker thread process pool cache buffer stream reader writer parser lexer token syntax tree compiler runtime module package library framework plugin extension config option setting flag feature toggle env environment variable constant function method class object instance type interface record struct enum union tuple field property attribute element document window frame panel modal dialog button input form label text title header footer sidebar menu item tab page layout grid row column cell table chart graph axis label legend tooltip theme color style font size width height margin padding border radius shadow opacity index count total sum average min max limit offset page cursor start end begin finish open close read write create update delete insert remove add get set find search filter sort map reduce merge split join trim format parse validate sanitize escape encode decode encrypt decrypt hash sign verify load save fetch send receive upload download sync async await retry timeout delay interval schedule queue dispatch emit subscribe publish notify render mount unmount refresh reload reset clear init setup teardown build test deploy release version tag branch commit merge rebase diff patch log debug info warn error fatal trace metric counter gauge histogram timer duration latency throughput request client server host port socket connection channel message payload header body status code result output input source target origin destination file folder directory path extension name size date time stamp created updated deleted active enabled disabled visible hidden selected checked valid invalid empty null default custom current previous next first last parent child root leaf sibling depth level order rank score weight priority urgent pending done failed success complete running stopped paused idle ready busy online offline local remote global private public internal external primary secondary temp tmp max min retry count user admin guest owner member role permission scope group team project workspace repo issue ticket comment review approve reject draft publish archive restore backup snapshot migrate schema table query database row column transaction lock unlock commit rollback batch bulk chunk slice page range span window frame tick step loop iterate yield generate random seed shuffle pick sample distinct unique duplicate clone copy move rename resolve reject handle throw catch finally assert expect mock stub spy fixture suite case unit integration end vim buffer register motion operator mode normal insert visual command macro keymap leader picker explorer plugin lazy treesitter lsp diagnostic format lint highlight`;

const sentenceText = `Small habits, repeated daily, end up shaping the whole week.
The kettle clicked off just as the last test turned green.
She kept her notes in plain text so they would outlive every app she tried.
A good commit message explains why the change was made, not only what changed.
The train was late again, so he opened his laptop and fixed two bugs.
Rain tapped on the window while the build finished in the background.
Nobody remembered who wrote the script, but everyone was afraid to touch it.
Learning a new editor feels slow for a week and fast for years afterwards.
The cat walked across the keyboard and somehow typed a valid command.
We moved the meeting to Thursday because half the team was out sick.
He labelled every cable in the cupboard and still could not find the right one.
The map was old, but the rivers were exactly where it said they would be.
Write the test first, watch it fail, then make it pass with the simplest code.
Morning light filled the kitchen as the coffee slowly dripped into the pot.
The library closed at six, so they finished the chapter on the steps outside.
Every shortcut you learn saves a second, and seconds add up to hours.
Her garden produced more tomatoes than the whole street could eat.
The error message was long, but the important part was on the last line.
They hiked to the top of the hill just before the clouds rolled in.
A clear name for a function is worth more than a long comment above it.
The old bridge creaked under the weight of the delivery truck.
He practised typing for ten minutes every evening and doubled his speed.
Backups are boring right up until the day you need one.
The children built a fort out of cushions and refused to come out for dinner.
She found the bug by reading the code out loud to a rubber duck.
Fresh snow covered the parked cars and muffled the sound of the city.
The recipe said twenty minutes, but the oven had other ideas.
Good tools disappear when you use them, leaving only the work in front of you.
The bus driver waved as the last passenger ran across the square.
After the update, the program started twice as fast and nobody knew why.
They painted the fence blue, then argued about whether it was really green.
Keep your functions short enough to fit on one screen.
The bakery on the corner sells out of bread by nine every morning.
He spent the afternoon sorting old photos into folders by year.
Typing without looking at the keys is a skill anyone can learn with practice.
The wind turned the umbrella inside out halfway across the bridge.
Clean up the code you touch, but do not rewrite what you do not understand.
The museum had a whole room full of clocks, all showing different times.
She tuned the guitar, played three chords, and called it a song.
A quiet office is great until someone starts eating crisps.
The server ran for three years without a restart before anyone noticed.
Ducks gathered at the edge of the pond, waiting for someone with bread.
Read the error, then read it again, because the answer is usually there.
The power went out just as the movie reached the best part.
He kept a list of things he wanted to automate and slowly worked through it.
The sun set behind the hills and the sky turned orange, then purple.
Two people looking at the same problem will see two different solutions.
The parcel arrived a week late, wrapped in far too much tape.
Saving often is a habit that will rescue you more than once.
They walked along the beach collecting smooth stones and bits of glass.
Our team decided to delete the feature nobody used, and nobody complained.
The tea had gone cold by the time the call finally ended.
A new keyboard is exciting for a day and then it is just a keyboard.
She drew a diagram on the whiteboard and the whole problem suddenly made sense.
The fox crossed the field at dawn, pausing once to look back.
He renamed every variable in the file and the code finally told a story.
The market was crowded, noisy, and full of the smell of fresh bread.
Simple solutions are often the hardest ones to find.
The lift was broken, so everyone took the stairs and complained about it.
Her first program printed one line, and she was proud of it for weeks.
The storm knocked over the neighbour's bins and scattered leaves everywhere.
Delete dead code; version control remembers it for you.
They watched the boats come into the harbour as the tide rose.
The meeting could have been an email, and the email could have been a sentence.
He brewed a fresh pot of coffee and sat down to write the release notes.
A long walk is sometimes the fastest way to solve a hard problem.
The printer jammed, as printers always do when you are in a hurry.
She practised the same scale every day until her fingers knew it by heart.
The festival filled the town with music, lights and far too many people.
Measure first, then optimise the part that is actually slow.
The puppy chewed one shoe from every pair in the house.
He packed his bag the night before so the morning would be calm.
The documentation was out of date, so they fixed it as they went.
Leaves crunched underfoot as they walked through the autumn park.
Most bugs live in the code you were sure was correct.
The kitchen smelled of cinnamon and warm apples all afternoon.
She set a timer for twenty five minutes and worked without distractions.
The old laptop was slow, but it still ran the editor perfectly.
They found a quiet table in the corner of the cafe and planned the trip.
Consistency beats intensity when you are learning something new.
The bridge lights came on one by one as evening fell over the river.
He typed the command, held his breath, and pressed enter.
A short break can turn a frustrating afternoon into a productive one.
The owl called from the forest edge long after midnight.
Every file should have one clear job.
The bakery queue moved slowly, but the croissants were worth it.
She closed all forty browser tabs and felt instantly lighter.
The road wound up the mountain through forests and small villages.
Test the boring cases too, because that is where surprises hide.
The radio played old songs while they repainted the kitchen.
He learned to touch type by copying out his favourite book.
The office plant survived the summer only because someone finally watered it.
A tidy desk does not make better code, but it does make finding your pen easier.
They reached the station just as the doors began to close.
Good names make comments unnecessary, and bad names make them essential.
The moon was so bright that night that the garden cast shadows.
She kept the release small so it would be easy to roll back.
The children counted the stars until they fell asleep in the car.
Learning Vim is like learning a language: awkward at first, then natural.
The final version was shorter, faster and much easier to read.`;

export const COMMON_WORDS: string[] = [...new Set(common.split(/\s+/).filter(Boolean))];
export const PROGRAMMING_WORDS: string[] = [...new Set(programming.split(/\s+/).filter(Boolean))];
export const SENTENCES: string[] = sentenceText.split("\n").map((s) => s.trim()).filter(Boolean);
