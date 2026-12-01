// Real books only. One line each: title | author | a line for the back cover (written for this game).
// Order of the blocks matches genres.js. Saved libraries remember books by position: only ever add to the end of a block,
// and leave the first 24 alone (libraries begun before there were more were dealt from those).
const T = s => s.trim().split('\n').map(l => l.split('|').map(x => x.trim()));
export const LIBRARY = [
T(`
Murder on the Orient Express|Agatha Christie|A snowbound train, one body, and a carriage full of alibis.
And Then There Were None|Agatha Christie|Ten guests on an island. Then nine. Then eight.
The Hound of the Baskervilles|Arthur Conan Doyle|Something enormous has been leaving footprints on the moor.
A Study in Scarlet|Arthur Conan Doyle|A doctor needs a flatmate. The flatmate needs a puzzle.
The Maltese Falcon|Dashiell Hammett|Everybody in San Francisco wants the same black bird.
The Big Sleep|Raymond Chandler|A dying general, two wild daughters, and a very tired private eye.
The Girl with the Dragon Tattoo|Stieg Larsson|A journalist, a hacker, and a girl missing for forty years.
Gone Girl|Gillian Flynn|She vanishes on their anniversary. He can't stop smiling.
In the Woods|Tana French|The detective has been to this crime scene before, as a child.
The Moonstone|Wilkie Collins|A cursed diamond is a difficult birthday present.
The Name of the Rose|Umberto Eco|Monks keep dying, and it all leads back to a library.
Rebecca|Daphne du Maurier|The first wife is gone. The house hasn't noticed.
The Thursday Murder Club|Richard Osman|Four retirees, one jigsaw room, and a real corpse at last.
The No. 1 Ladies' Detective Agency|Alexander McCall Smith|Bush tea, a tiny white van, and Botswana's finest snoop.
Big Little Lies|Liane Moriarty|Somebody dies at the school trivia night.
The Da Vinci Code|Dan Brown|A dead curator leaves a riddle on the floor of the Louvre.
The Woman in White|Wilkie Collins|A stranger on a moonlit road asks the way to London.
Death on the Nile|Agatha Christie|A honeymoon cruise with one passenger too many.
The Murder of Roger Ackroyd|Agatha Christie|The village doctor tells you everything. Almost.
The Cuckoo's Calling|Robert Galbraith|A model falls from a balcony, and a broke detective answers the phone.
Magpie Murders|Anthony Horowitz|The manuscript is missing its last chapter. So is the author.
The Silent Patient|Alex Michaelides|She shot her husband and never spoke again.
Strangers on a Train|Patricia Highsmith|Two men, two problems, one terrible swap.
The Secret History|Donna Tartt|The Greek class has killed someone. You know who by page one.
The A.B.C. Murders|Agatha Christie|The killer works through the alphabet and leaves a railway guide.
The Murder at the Vicarage|Agatha Christie|The colonel is found dead in the study, and Miss Marple has views.
The Body in the Library|Agatha Christie|Nobody in the house has ever seen her before.
Evil Under the Sun|Agatha Christie|Poirot's beach holiday is spoiled by a strangling.
Five Little Pigs|Agatha Christie|Sixteen years on, five witnesses remember one poisoned painter.
A Murder Is Announced|Agatha Christie|The local paper prints the time and place in advance.
Crooked House|Agatha Christie|The old man was poisoned, and the whole family hopes it was the wife.
The Mysterious Affair at Styles|Agatha Christie|A small Belgian refugee takes an interest in the cocoa.
Peril at End House|Agatha Christie|She keeps having accidents that aren't.
4.50 from Paddington|Agatha Christie|One train passes another, and someone is strangled in the window.
Endless Night|Agatha Christie|They build a dream house on land that everyone says is cursed.
The Sign of the Four|Arthur Conan Doyle|Six pearls by post, a wooden leg, and a chase down the Thames.
The Adventures of Sherlock Holmes|Arthur Conan Doyle|Twelve callers climb the stairs at Baker Street.
The Valley of Fear|Arthur Conan Doyle|A coded warning arrives a little too late.
Whose Body?|Dorothy L. Sayers|A stranger in the bathtub, wearing only a pince-nez.
Strong Poison|Dorothy L. Sayers|Lord Peter has a month to save the woman in the dock.
Gaudy Night|Dorothy L. Sayers|Someone at the women's college is sending poisonous notes.
The Nine Tailors|Dorothy L. Sayers|An extra corpse turns up in a grave, and the church bells know why.
Murder Must Advertise|Dorothy L. Sayers|A copywriter falls down the office stairs. His replacement asks questions.
The Thin Man|Dashiell Hammett|A retired detective, his wife, their dog, and a missing inventor.
Red Harvest|Dashiell Hammett|A detective cleans up a crooked town by setting it on itself.
Farewell, My Lovely|Raymond Chandler|A giant fresh out of prison wants to find his Velma.
The Long Goodbye|Raymond Chandler|Marlowe drives a friend to the border and pays for it.
The Lady in the Lake|Raymond Chandler|He goes looking for one wife and finds another, under the dock.
The Daughter of Time|Josephine Tey|A policeman in a hospital bed reopens a case from 1483.
Brat Farrar|Josephine Tey|A stranger arrives claiming to be the heir who vanished.
A Man Lay Dead|Ngaio Marsh|The house party is playing at murder when the gong sounds.
The Tiger in the Smoke|Margery Allingham|A killer walks free in the London fog.
Cover Her Face|P.D. James|The parlormaid announces her engagement and is dead by morning.
An Unsuitable Job for a Woman|P.D. James|Cordelia Gray inherits a failing agency and a gun.
A Judgement in Stone|Ruth Rendell|The first line gives you the killer and the motive. Keep reading.
From Doon with Death|Ruth Rendell|A dull housewife, and a shelf of books inscribed by a stranger.
Last Bus to Woodstock|Colin Dexter|Inspector Morse, two hitchhikers, and only one who got there.
Knots and Crosses|Ian Rankin|Somebody is mailing Detective Rebus bits of string.
A Place of Execution|Val McDermid|A girl walks her dog out of a tiny village and never returns.
Still Life|Louise Penny|An arrow in the autumn woods of a village that isn't on maps.
Bury Your Dead|Louise Penny|Inspector Gamache and a body in the basement of a Quebec library.
The Beautiful Mystery|Louise Penny|A choirmaster is killed in a monastery sworn to silence.
The Likeness|Tana French|The victim has the detective's face, so she moves into her life.
Faithful Place|Tana French|His girl never showed up. Twenty-two years later, her suitcase does.
Sharp Objects|Gillian Flynn|A reporter goes home to cover two murders and stay with Mother.
Dark Places|Gillian Flynn|She testified against her brother at seven. She might have been wrong.
The Girl Who Played with Fire|Stieg Larsson|Her fingerprints are on the gun that killed a journalist.
The Girl on the Train|Paula Hawkins|She sees something from the window, but she had been drinking.
In a Dark, Dark Wood|Ruth Ware|A weekend party in a glass house, and one guest won't be leaving.
The Woman in Cabin 10|Ruth Ware|A splash in the night, and every passenger accounted for.
The Guest List|Lucy Foley|An island wedding, a storm, and a lot of people with reasons.
The Hunting Party|Lucy Foley|Old friends are snowed in for New Year, and one is found dead.
The Man Who Died Twice|Richard Osman|Four pensioners, stolen diamonds, and Elizabeth's old flame.
The Silkworm|Robert Galbraith|The missing novelist had written something nasty about everyone.
The Word Is Murder|Anthony Horowitz|She plans her own funeral, and six hours later she needs it.
Moonflower Murders|Anthony Horowitz|The answer is hidden in a whodunit nobody read closely enough.
The 7½ Deaths of Evelyn Hardcastle|Stuart Turton|The same party, every day, in a different guest's shoes.
The Dry|Jane Harper|A drought, a funeral, and a policeman who left town years ago.
The Black Echo|Michael Connelly|Detective Bosch knows the body in the drainpipe.
The Lincoln Lawyer|Michael Connelly|He runs his practice from the back seat, until a client scares him.
"A" Is for Alibi|Sue Grafton|Kinsey Millhone reopens the case of a wife already convicted.
Devil in a Blue Dress|Walter Mosley|Easy Rawlins needs to pay his mortgage, so he looks for a woman.
Indemnity Only|Sara Paretsky|V.I. Warshawski is hired in the dark by a man using a false name.
One for the Money|Janet Evanovich|Broke in Trenton, she takes up bounty hunting. Her ex is first.
Along Came a Spider|James Patterson|Two children vanish from a private school with their math teacher.
Faceless Killers|Henning Mankell|An old farmer's wife dies whispering one word. Wallander listens.
The Snowman|Jo Nesbø|It stands in the yard, wearing the missing woman's scarf.
The Devotion of Suspect X|Keigo Higashino|A math teacher builds his neighbor the perfect alibi.
The Honjin Murders|Seishi Yokomizo|A wedding night, a locked house, untouched snow, and koto music.
The Sweetness at the Bottom of the Pie|Alan Bradley|An eleven-year-old chemist finds a dying man among the cucumbers.
A Morbid Taste for Bones|Ellis Peters|Brother Cadfael goes to fetch a saint and finds a fresh corpse.
The Murders in the Rue Morgue|Edgar Allan Poe|A locked room, and a voice no witness can place.
The Innocence of Father Brown|G.K. Chesterton|A round little priest understands criminals far too well.
Trent's Last Case|E.C. Bentley|The detective solves it, falls in love, and is completely mistaken.
In a Lonely Place|Dorothy B. Hughes|The detective's best friend is very curious about the strangler.
The Postman Always Rings Twice|James M. Cain|A drifter, a diner, and a wife who wants to be a widow.
The Talented Mr. Ripley|Patricia Highsmith|He admires his rich friend's life so much that he takes it.
The Hollow Man|John Dickson Carr|A masked caller leaves a locked room and no footprints in the snow.
The Mystery of the Yellow Room|Gaston Leroux|She was attacked behind a bolted door, and there was no way out.
Mystic River|Dennis Lehane|Three boyhood friends: a father, a suspect, and the detective.
`), T(`
The Notebook|Nicholas Sparks|An old man reads the same story aloud every single day.
Outlander|Diana Gabaldon|She touches a stone in 1945 and lands among Highlanders.
Pride and Prejudice|Jane Austen|He is tolerable, she supposes.
Me Before You|Jojo Moyes|Six months, loud tights, and a man who has made up his mind.
The Hating Game|Sally Thorne|Two desks, one promotion, and a great deal of staring.
Beach Read|Emily Henry|A blocked novelist moves next door to her rival.
People We Meet on Vacation|Emily Henry|Ten summers of trips, and the one they don't discuss.
Red, White & Royal Blue|Casey McQuiston|The First Son and the prince ruin a very expensive cake.
The Kiss Quotient|Helen Hoang|She loves equations, so she hires a tutor for the rest.
It Ends with Us|Colleen Hoover|A florist, a surgeon, and the boy she once fed.
The Duke and I|Julia Quinn|They are only pretending to court. Naturally.
Persuasion|Jane Austen|Eight years later, the captain she turned down walks in.
The Time Traveler's Wife|Audrey Niffenegger|He keeps disappearing. She keeps waiting in the meadow.
Love Story|Erich Segal|Harvard boy meets Radcliffe girl over a library book.
P.S. I Love You|Cecelia Ahern|He left her a letter for every month he's gone.
The Bridges of Madison County|Robert James Waller|A photographer stops to ask for directions.
A Walk to Remember|Nicholas Sparks|The minister's daughter makes him promise not to fall for her.
The Rosie Project|Graeme Simsion|A geneticist designs a questionnaire to find a wife.
Eleanor & Park|Rainbow Rowell|Two misfits share a bus seat and a Walkman.
To All the Boys I've Loved Before|Jenny Han|Her secret letters have all been mailed.
Bridget Jones's Diary|Helen Fielding|Cigarettes, calories, and two unsuitable men, carefully tallied.
The Love Hypothesis|Ali Hazelwood|She kisses the first man she sees. He's the worst professor on campus.
One Day|David Nicholls|The same two people, on the same date, for twenty years.
Call Me by Your Name|André Aciman|Peaches, bicycles, and one Italian summer.
Sense and Sensibility|Jane Austen|One sister feels everything. The other makes lists.
Emma|Jane Austen|She arranges everyone's marriage and misreads every heart, including hers.
Mansfield Park|Jane Austen|The poor cousin watches, waits, and quietly loves Edmund.
Jane Eyre|Charlotte Brontë|Reader, she married him. It took a while.
Cotillion|Georgette Heyer|A pretend engagement to a sweet dandy, just to make his cousin jealous.
The Grand Sophy|Georgette Heyer|She arrives with a monkey, a parrot, and plans for everyone's heart.
Venetia|Georgette Heyer|A sheltered beauty and the wicked baron next door.
Frederica|Georgette Heyer|A bored marquis is undone by her brothers, her dog, and a balloon.
Devil's Cub|Georgette Heyer|He means to run off with one sister and gets the sensible one.
These Old Shades|Georgette Heyer|A duke buys a page boy in Paris who is not a boy.
North and South|Elizabeth Gaskell|A parson's daughter and a mill owner argue their way to love.
A Room with a View|E.M. Forster|He kisses her in a field of violets, and she goes home to a fiancé.
Dear John|Nicholas Sparks|A soldier home on leave, and two weeks that become seven years of letters.
The Last Song|Nicholas Sparks|A sulky pianist, a beach summer, and the boy with the sea turtles.
Safe Haven|Nicholas Sparks|She's hiding in a small town. The shopkeeper is very kind.
The Lucky One|Nicholas Sparks|He finds her photograph in the desert and walks to North Carolina.
Nights in Rodanthe|Nicholas Sparks|Two bruised hearts and a storm at an empty inn.
After You|Jojo Moyes|Louisa tries to live without him, and meets a man in an ambulance.
The Last Letter from Your Lover|Jojo Moyes|She's lost her memory, but someone signed "B" wants to run away with her.
Book Lovers|Emily Henry|Two city editors keep meeting in the small town where neither belongs.
Happy Place|Emily Henry|They broke up months ago and haven't told their friends. One bed.
Funny Story|Emily Henry|Her ex leaves her for his best friend, so she moves in with that friend's ex.
One Last Stop|Casey McQuiston|The beautiful girl on the Q train has been riding it since the seventies.
The Bride Test|Helen Hoang|His mother flies in a girl from Vietnam to teach him about love.
The Heart Principle|Helen Hoang|A burned-out violinist plans a one-night stand and can't stop at one.
Ugly Love|Colleen Hoover|Two rules: don't ask about the past, don't expect a future.
November 9|Colleen Hoover|They agree to meet once a year, on the same day, and fall in love.
It Starts with Us|Colleen Hoover|Lily runs into her first love again, at last with no one in the way.
Reminders of Him|Colleen Hoover|Out of prison and missing her daughter, she falls for the one man who shouldn't help.
Confess|Colleen Hoover|An artist paints strangers' secrets and falls for the girl at his door.
The Viscount Who Loved Me|Julia Quinn|He means to marry her sister. She means to stop him. There's a bee.
An Offer from a Gentleman|Julia Quinn|A masked ball, a lost glove, and Benedict can't find her.
Romancing Mister Bridgerton|Julia Quinn|The wallflower has loved Colin for half her life.
Love on the Brain|Ali Hazelwood|Two rival scientists must build a helmet together without kissing.
Love, Theoretically|Ali Hazelwood|A physicist moonlights as a fake girlfriend, until the brother interviews her.
99 Percent Mine|Sally Thorne|She's loved her twin's best friend forever, and now he's renovating her house.
The Wedding Date|Jasmine Guillory|Stuck in an elevator, he asks a stranger to be his plus-one.
The Proposal|Jasmine Guillory|She says no on the stadium screen. A handsome doctor gets her out.
The Unhoneymooners|Christina Lauren|Everyone at the wedding is sick but two, so the enemies take the trip.
In a Holidaze|Christina Lauren|She relives the same Christmas until she gets the right kiss.
Josh and Hazel's Guide to Not Dating|Christina Lauren|They keep setting each other up on terrible double dates.
Get a Life, Chloe Brown|Talia Hibbert|She has a list for being reckless, and the superintendent has a motorcycle.
Take a Hint, Dani Brown|Talia Hibbert|A security guard carries her out of a fire drill, and it goes viral.
Act Your Age, Eve Brown|Talia Hibbert|She hits her new boss with her car, then bakes for his inn.
It Happened One Summer|Tessa Bailey|A Hollywood party girl is exiled to a fishing town and a gruff captain.
Hook, Line, and Sinker|Tessa Bailey|A flirty fisherman coaches his best friend on winning somebody else.
The Spanish Love Deception|Elena Armas|She needs a fake boyfriend for a wedding in Spain. Her rival volunteers.
Part of Your World|Abby Jimenez|A city surgeon, a small-town carpenter, and a baby goat in pajamas.
Just for the Summer|Abby Jimenez|Everyone they date finds true love next, so they date each other.
Yours Truly|Abby Jimenez|Two rival doctors at one hospital start passing each other letters.
Better Than the Movies|Lynn Painter|She plots to win her crush with help from the annoying boy next door.
P.S. I Still Love You|Jenny Han|The pretend boyfriend is real now, and another letter gets an answer.
The Summer I Turned Pretty|Jenny Han|A beach house, two brothers, and a girl who finally gets noticed.
Anna and the French Kiss|Stephanie Perkins|Boarding school in Paris, and the boy with the perfect hair is taken.
Lola and the Boy Next Door|Stephanie Perkins|The boy who broke her heart moves back, window facing hers.
The Fault in Our Stars|John Green|Two teenagers meet at a support group and fall for each other in Amsterdam.
Attachments|Rainbow Rowell|He reads her work emails for a living and falls for her by page ten.
The Sun Is Also a Star|Nicola Yoon|She has one day left in New York. He has one day to win her.
Everything, Everything|Nicola Yoon|She can't leave the house, and he just moved in next door.
Devil in Winter|Lisa Kleypas|A shy heiress proposes marriage to the worst rake in London.
Secrets of a Summer Night|Lisa Kleypas|Four wallflowers make a pact to find each other husbands.
Lord of Scoundrels|Loretta Chase|The wickedest man in Paris meets a lady who shoots back.
The Flame and the Flower|Kathleen E. Woodiwiss|A sea captain and a runaway are marched to the altar.
Vision in White|Nora Roberts|A wedding photographer swoons over an English teacher who trips a lot.
Bringing Down the Duke|Evie Dunmore|A suffragist must win over the coldest duke in England.
The Duchess Deal|Tessa Dare|A scarred duke needs an heir, and the seamstress needs paying.
Nine Rules to Break When Romancing a Rake|Sarah MacLean|A spinster makes a list, and starts by kissing someone well.
Boyfriend Material|Alexis Hall|A rock star's messy son needs a respectable man for show.
Written in the Stars|Alexandria Bellefleur|An astrologer and an actuary fake a romance until New Year's.
One Day in December|Josie Silver|Love at first sight through a bus window, and then he dates her best friend.
If I Never Met You|Mhairi McFarlane|Two lawyers stage an office romance on social media.
The Flatshare|Beth O'Leary|They share one bed, at different hours, and have never met.
Can You Keep a Secret?|Sophie Kinsella|She blurts everything to a stranger on a plane. He's her new boss.
Love, Rosie|Cecelia Ahern|Best friends since five, and never single at the same time.
Crazy Rich Asians|Kevin Kwan|She meets her boyfriend's family, and they own half of Singapore.
Things We Never Got Over|Lucy Score|A runaway bride, a niece she never knew, and a grumpy bearded barber.
`), T(`
The Hobbit|J.R.R. Tolkien|Thirteen dwarves turn up for tea and stay for the adventure.
The Fellowship of the Ring|J.R.R. Tolkien|Nine walkers and one small piece of jewelry.
A Game of Thrones|George R.R. Martin|Winter is coming and nobody at court is listening.
The Lion, the Witch and the Wardrobe|C.S. Lewis|Behind the fur coats, it is snowing.
Harry Potter and the Sorcerer's Stone|J.K. Rowling|The letters keep coming, even under the stairs.
The Name of the Wind|Patrick Rothfuss|An innkeeper admits he used to be a legend.
A Wizard of Earthsea|Ursula K. Le Guin|A proud boy lets a shadow into the world.
The Last Unicorn|Peter S. Beagle|She leaves her forest to find out where the others went.
Mistborn|Brandon Sanderson|Thieves swallow metal and plan to rob a god.
The Way of Kings|Brandon Sanderson|Storms, bridges, and knights who broke their oaths.
American Gods|Neil Gaiman|An ex-con takes a job driving a man called Wednesday.
Stardust|Neil Gaiman|He promises her a fallen star. It turns out to be a person.
The Color of Magic|Terry Pratchett|A flat world, four elephants, one turtle, and a tourist.
The Princess Bride|William Goldman|Fencing, giants, revenge, and the good parts only.
Eragon|Christopher Paolini|The blue stone he found is hatching.
The Golden Compass|Philip Pullman|A girl, an armored bear, and a soul shaped like an animal.
Jonathan Strange & Mr Norrell|Susanna Clarke|Two gentlemen bring practical magic back to England, with footnotes.
The Eye of the World|Robert Jordan|Three village boys, and the Dark One wants one of them.
Uprooted|Naomi Novik|Every ten years the wizard takes a girl to his tower.
Howl's Moving Castle|Diana Wynne Jones|A hatmaker is turned ninety and moves in with a vain wizard.
The Night Circus|Erin Morgenstern|It arrives without warning and opens only after dark.
Assassin's Apprentice|Robin Hobb|The king's bastard learns a quiet trade.
Children of Blood and Bone|Tomi Adeyemi|Magic died in one night. She means to bring it back.
The Once and Future King|T.H. White|A boy called Wart pulls a sword out of a stone.
The Two Towers|J.R.R. Tolkien|The company has split, and two hobbits have hired a bad guide.
The Return of the King|J.R.R. Tolkien|A king comes home while two small friends climb a burning mountain.
The Silmarillion|J.R.R. Tolkien|Elves, stolen jewels, and the making of the whole world.
A Clash of Kings|George R.R. Martin|Five kings, one throne, and a red comet overhead.
A Storm of Swords|George R.R. Martin|Beware of weddings.
Prince Caspian|C.S. Lewis|A horn calls the four back, a thousand years too late.
The Voyage of the Dawn Treader|C.S. Lewis|A ship sails off the edge of the map, and Eustace becomes a dragon.
The Silver Chair|C.S. Lewis|Two schoolchildren and a gloomy marsh-wiggle look for a lost prince.
The Magician's Nephew|C.S. Lewis|Magic rings, a wicked queen, and a lion singing up a world.
Harry Potter and the Chamber of Secrets|J.K. Rowling|Something is slithering inside the castle walls.
Harry Potter and the Prisoner of Azkaban|J.K. Rowling|A wizard has broken out, and the guards are worse.
Harry Potter and the Goblet of Fire|J.K. Rowling|Three champions were expected. Four names come out.
The Wise Man's Fear|Patrick Rothfuss|Day two of the story: the Maer, the Fae, and the wind.
The Tombs of Atuan|Ursula K. Le Guin|A girl rules the dark under the stones, until a wizard's light.
The Farthest Shore|Ursula K. Le Guin|Magic is draining from the islands, and Ged sails after it.
The Well of Ascension|Brandon Sanderson|They killed the immortal emperor. Now they have to run things.
Words of Radiance|Brandon Sanderson|The knights are returning, and so are the Voidbringers.
Elantris|Brandon Sanderson|A city of gods went dark, and its gods went rotten.
Warbreaker|Brandon Sanderson|Breath wakes cloth, color feeds magic, and the sword talks.
Tress of the Emerald Sea|Brandon Sanderson|A girl who collects cups sails an ocean of deadly spores.
Neverwhere|Neil Gaiman|He helps a bleeding girl and falls into the London beneath London.
Anansi Boys|Neil Gaiman|His father was a spider god, and his brother just moved in.
Guards! Guards!|Terry Pratchett|Somebody has summoned a dragon, and the Night Watch is four men.
Mort|Terry Pratchett|A gangly boy is apprenticed to Death, who likes cats.
Small Gods|Terry Pratchett|A great god finds himself a tortoise with one believer.
Equal Rites|Terry Pratchett|The eighth son of an eighth son turns out to be a daughter.
Going Postal|Terry Pratchett|A con man is sentenced to run the Ankh-Morpork post, golems included.
Wyrd Sisters|Terry Pratchett|Three witches, a stolen crown, and a kingdom that minds.
Good Omens|Terry Pratchett & Neil Gaiman|An angel and a demon misplace the Antichrist.
Eldest|Christopher Paolini|The dragon rider goes to the elves to study.
Brisingr|Christopher Paolini|He needs a sword of his own, so he forges a burning one.
The Subtle Knife|Philip Pullman|A boy finds a window in the air and a blade that cuts more.
The Amber Spyglass|Philip Pullman|Two children, a war on heaven, and a way to see Dust.
Piranesi|Susanna Clarke|He lives in a House of endless halls, statues, and tides.
The Great Hunt|Robert Jordan|The Horn that wakes dead heroes has been stolen.
The Dragon Reborn|Robert Jordan|A sword hangs in the Stone, and only one man may draw it.
Spinning Silver|Naomi Novik|A moneylender's daughter boasts too loudly, and a winter king hears.
His Majesty's Dragon|Naomi Novik|A navy captain in Napoleon's day acquires an egg. It hatches.
A Deadly Education|Naomi Novik|At this school for wizards, the cafeteria eats you.
Castle in the Air|Diana Wynne Jones|A carpet seller buys one that flies.
Charmed Life|Diana Wynne Jones|An orphan with a terrible witch for a sister moves to Chrestomanci Castle.
Royal Assassin|Robin Hobb|The king is failing, the raiders are coming, and Fitz has a wolf.
Ship of Magic|Robin Hobb|The figurehead is carved of wizardwood, and it's about to wake.
The Blade Itself|Joe Abercrombie|A torturer, a barbarian, and a swordsman are gathered by a bald mage.
The Lies of Locke Lamora|Scott Lynch|Gentleman thieves in a city of alien glass and a Bondsmage.
Gardens of the Moon|Steven Erikson|Gods, mages, and tired soldiers fight over the last free city.
The Fifth Season|N.K. Jemisin|She can still earthquakes with her mind, and the ground hates everyone.
The Hundred Thousand Kingdoms|N.K. Jemisin|She's summoned to a palace in the sky where gods are kept as slaves.
Six of Crows|Leigh Bardugo|Six outcasts with a little magic and an impossible heist.
Shadow and Bone|Leigh Bardugo|An orphan mapmaker turns out to summon the sun.
Throne of Glass|Sarah J. Maas|The king holds a contest, and the assassin has to win it.
A Court of Thorns and Roses|Sarah J. Maas|She kills a wolf in the woods, and a faerie lord comes to collect.
Fourth Wing|Rebecca Yarros|At the war college you bond with a dragon, or you're toast.
The Cruel Prince|Holly Black|A mortal girl grows up in the High Court of Faerie, hating it.
The Poppy War|R.F. Kuang|A war orphan aces the exam and learns to call down a fire god.
The Priory of the Orange Tree|Samantha Shannon|A queen, a dragonrider, and a secret society of mages.
The Bear and the Nightingale|Katherine Arden|In the frozen north, a girl can still see the house spirits.
The Goblin Emperor|Katherine Addison|An airship crash leaves the half-goblin son with the elves' throne.
The City of Brass|S.A. Chakraborty|A Cairo con artist accidentally summons a djinn.
The Grace of Kings|Ken Liu|A bandit and a duke's son topple an empire, with meddling gods.
The Neverending Story|Michael Ende|A boy steals a book, and the book starts to need him.
Inkheart|Cornelia Funke|When her father reads aloud, the villains climb out of the pages.
The Hero and the Crown|Robin McKinley|A clumsy princess learns to kill dragons with the right ointment.
Nine Princes in Amber|Roger Zelazny|He wakes with no memory, heir to the one true world.
Elric of Melniboné|Michael Moorcock|A pale emperor carries a black sword that drinks souls.
The Sword of Shannara|Terry Brooks|A half-elf innkeeper's boy is the last who can lift it.
Pawn of Prophecy|David Eddings|A farm boy's Aunt Pol is several thousand years old.
Magician|Raymond E. Feist|A kitchen boy becomes a sorcerer when a rift opens in the sky.
Legend|David Gemmell|An old axeman walks to a doomed fortress of six walls.
Wizard's First Rule|Terry Goodkind|A woodsman is handed the Sword of Truth.
Dragons of Autumn Twilight|Margaret Weis & Tracy Hickman|Old friends meet at an inn in a tree, and draconians follow.
Tigana|Guy Gavriel Kay|A sorcerer has wiped a country's name from every memory.
The Crystal Cave|Mary Stewart|Young Merlin finds his magic in a cave of light.
The Magicians|Lev Grossman|He gets into a secret college for magic and is still unhappy.
Lud-in-the-Mist|Hope Mirrlees|A respectable town keeps finding smuggled fairy fruit.
The King of Elfland's Daughter|Lord Dunsany|The people ask to be ruled by a magic lord, and get one.
`), T(`
Guns, Germs, and Steel|Jared Diamond|Why some continents ended up with all the cargo.
Sapiens|Yuval Noah Harari|How one unremarkable ape came to run the place.
The Guns of August|Barbara W. Tuchman|One month in 1914, and everything after it.
A People's History of the United States|Howard Zinn|The same country, told from underneath.
The Rise and Fall of the Third Reich|William L. Shirer|A reporter who was there goes through the paperwork.
SPQR|Mary Beard|A thousand years of Rome, with the statues talking back.
1776|David McCullough|One very bad year for an army without shoes.
The Silk Roads|Peter Frankopan|The world as seen from its middle.
Band of Brothers|Stephen E. Ambrose|Easy Company, from training camp to the Eagle's Nest.
The Devil in the White City|Erik Larson|An architect and a killer, both busy at the same fair.
Team of Rivals|Doris Kearns Goodwin|He beat them all, then hired them.
The Histories|Herodotus|Persians, Greeks, and some very tall tales about ants.
The History of the Peloponnesian War|Thucydides|Athens against Sparta, by a general with time on his hands.
The Decline and Fall of the Roman Empire|Edward Gibbon|Six volumes of things going downhill.
Salt: A World History|Mark Kurlansky|Empires rise and fall over what's in the shaker.
Bury My Heart at Wounded Knee|Dee Brown|The American West, from the people already living there.
Dunkirk|Walter Lord|Little boats, a long beach, and a narrow sea.
Stalingrad|Antony Beevor|A city fought over room by room, in winter.
The Warmth of Other Suns|Isabel Wilkerson|Six million people pack up and head north.
Genghis Khan and the Making of the Modern World|Jack Weatherford|Paper money, the post, and a great many horses.
A Distant Mirror|Barbara W. Tuchman|The fourteenth century: plague, popes, and bad weather.
King Leopold's Ghost|Adam Hochschild|One king's private colony, and those who exposed it.
Midnight in Chernobyl|Adam Higginbotham|The safety test ran late into the night.
The Splendid and the Vile|Erik Larson|A year of bombs, speeches, and cigars in the bath.
The March of Folly|Barbara W. Tuchman|Governments doing the wrong thing on purpose, from Troy to Vietnam.
The Proud Tower|Barbara W. Tuchman|The world just before 1914, not looking down.
No Ordinary Time|Doris Kearns Goodwin|The Roosevelt White House, full of guests, with a war on.
The Johnstown Flood|David McCullough|In 1889 a rich club's dam gave way above a valley.
The Great Bridge|David McCullough|Fourteen years of wire, mud, and politics over the East River.
The Path Between the Seas|David McCullough|Digging Panama: mosquitoes, bankruptcies, and one revolution.
Dead Wake|Erik Larson|The Lusitania sails, and a U-boat is waiting.
Isaac's Storm|Erik Larson|Galveston, 1900. The weatherman was sure it would pass.
The Demon of Unrest|Erik Larson|Five months between an election and the guns at Fort Sumter.
In the Garden of Beasts|Erik Larson|An American ambassador's family watches Berlin change in 1933.
Berlin: The Downfall 1945|Antony Beevor|The last weeks of the Third Reich, street by street.
D-Day: The Battle for Normandy|Antony Beevor|From the beaches to Paris, hedgerow by hedgerow.
The Second World War|Antony Beevor|Every front, from Manchuria to the bunker.
Citizen Soldiers|Stephen E. Ambrose|American infantrymen from Normandy to the German surrender.
Undaunted Courage|Stephen E. Ambrose|Lewis and Clark walk off the edge of the map.
Nothing Like It in the World|Stephen E. Ambrose|The men who laid the railroad across America.
Emperor of Rome|Mary Beard|What Caesar actually did all day, from paperwork to dinner.
The Fires of Vesuvius|Mary Beard|Pompeii as it was lived in: bars, brothels, and bad teeth.
Rubicon|Tom Holland|The last years of the Roman Republic, and the river Caesar crossed.
Persian Fire|Tom Holland|The first world empire comes for a few quarrelsome Greek towns.
Dominion|Tom Holland|How an executed man's followers remade the West.
The First Crusade|Peter Frankopan|The call came from the East, and from an emperor in trouble.
Cod|Mark Kurlansky|A thousand years of wars and voyages over one fish.
Bury the Chains|Adam Hochschild|Twelve men in a London print shop set out to end the slave trade.
To End All Wars|Adam Hochschild|Britain, 1914 to 1918, and the ones who refused to fight.
Spain in Our Hearts|Adam Hochschild|Americans who volunteered for someone else's civil war.
Catastrophe 1914|Max Hastings|Europe goes to war, and the first autumn is the bloodiest.
The Face of Battle|John Keegan|What it was like to stand at Agincourt, Waterloo, and the Somme.
The First World War|John Keegan|Four years in the trenches, and how nobody could stop it.
The Sleepwalkers|Christopher Clark|How Europe's statesmen wandered into 1914.
Paris 1919|Margaret MacMillan|Six months when three men redrew the map of the world.
The War That Ended Peace|Margaret MacMillan|Europe's long road to 1914, and the turnings it missed.
Postwar|Tony Judt|Europe since 1945, up from the rubble.
Bloodlands|Timothy Snyder|The lands between Hitler and Stalin, where the worst was done.
Gulag|Anne Applebaum|The Soviet camps, from their first island to their last days.
Red Famine|Anne Applebaum|How Stalin starved Ukraine.
Iron Curtain|Anne Applebaum|Eastern Europe is taken over, one youth club at a time.
A People's Tragedy|Orlando Figes|The Russian Revolution, from bread lines to Lenin's death.
Natasha's Dance|Orlando Figes|Three centuries of Russia in its songs, icons, and salons.
The Crimean War|Orlando Figes|Holy places, the Light Brigade, and the first war with photographs.
1453|Roger Crowley|A young sultan brings enormous guns to the walls of Constantinople.
City of Fortune|Roger Crowley|Venice, from mudbank to ruler of the sea.
Empires of the Sea|Roger Crowley|Ottomans, knights, and galleys fight for the Mediterranean.
The Anarchy|William Dalrymple|A trading company with a private army swallows India.
Return of a King|William Dalrymple|Britain invades Afghanistan in 1839. One man rides back.
A Short History of Byzantium|John Julius Norwich|Eleven centuries of emperors, many of them blinded.
The Annals|Tacitus|Rome under Tiberius, Claudius, and Nero, told through clenched teeth.
The Early History of Rome|Livy|From the wolf and the twins to the Gauls at the gates.
The Gallic War|Julius Caesar|A general reports on his own campaigns, glowingly.
Anabasis|Xenophon|Ten thousand stranded Greek soldiers march home to the sea.
Empire of the Summer Moon|S.C. Gwynne|The rise and fall of the Comanche on the southern plains.
Killers of the Flower Moon|David Grann|Oklahoma, 1921. Oil makes the Osage rich, and then they start dying.
The Wager|David Grann|A British warship wrecks in 1741, and two groups come home with two stories.
1491|Charles C. Mann|The Americas before Columbus, far busier than you were taught.
1493|Charles C. Mann|What crossed the ocean after Columbus: potatoes, silver, and malaria.
Collapse|Jared Diamond|Easter Island, the Maya, the Greenland Norse, and what went wrong.
One Summer: America, 1927|Bill Bryson|Lindbergh flies, Babe Ruth swings, and the Mississippi floods.
Battle Cry of Freedom|James M. McPherson|The American Civil War and the years that made it.
The Civil War: A Narrative|Shelby Foote|Three enormous volumes, from Sumter to Appomattox.
Mayflower|Nathaniel Philbrick|After the first Thanksgiving came fifty years and a war.
In the Heart of the Sea|Nathaniel Philbrick|In 1820 a whale sank the Essex. Melville took notes.
Endurance|Alfred Lansing|Shackleton's ship is crushed in the ice, and nobody is coming.
The Longest Day|Cornelius Ryan|June 6, 1944, hour by hour, from both sides.
A Bridge Too Far|Cornelius Ryan|Arnhem, 1944. The plan had one river more than it could manage.
Hiroshima|John Hersey|Six people, and what each was doing at 8:15 that morning.
The Making of the Atomic Bomb|Richard Rhodes|From a London street corner to the New Mexico desert.
Operation Mincemeat|Ben Macintyre|In 1943 a dead man with a briefcase fooled the German army.
Rogue Heroes|Ben Macintyre|How a few misfits in the desert founded the SAS.
Colditz|Ben Macintyre|The castle where the Nazis kept every prisoner who kept escaping.
The Worst Hard Time|Timothy Egan|The families who stayed through the Dust Bowl.
Hidden Figures|Margot Lee Shetterly|The Black women at NASA whose arithmetic won the space race.
Say Nothing|Patrick Radden Keefe|A mother is taken in Belfast, and the Troubles keep the secret.
The Great Influenza|John M. Barry|1918: a war, a virus, and the doctors who were too late.
The Ghost Map|Steven Johnson|London, 1854. A doctor traces cholera to one water pump.
Longitude|Dava Sobel|Ships kept getting lost, and a clockmaker had the answer.
Krakatoa|Simon Winchester|The day in 1883 when the world heard an island explode.
`), T(`
Dune|Frank Herbert|A desert planet, a family feud, and very large worms.
The Hitchhiker's Guide to the Galaxy|Douglas Adams|Earth is demolished on a Thursday. Bring a towel.
Ender's Game|Orson Scott Card|The best general they have is eight years old.
Neuromancer|William Gibson|A washed-up hacker is offered one last run.
Foundation|Isaac Asimov|A mathematician has calculated the fall of the empire.
I, Robot|Isaac Asimov|Three simple laws, and everything they forgot to cover.
The Martian|Andy Weir|Stranded, sarcastic, and growing potatoes.
Project Hail Mary|Andy Weir|He wakes up on a spaceship and can't recall his own name.
Fahrenheit 451|Ray Bradbury|Firemen start the fires. Best not shelved near this one.
The Left Hand of Darkness|Ursula K. Le Guin|An envoy on a world of ice where nobody is only one thing.
Snow Crash|Neal Stephenson|A pizza courier with swords takes on a virus for the mind.
2001: A Space Odyssey|Arthur C. Clarke|There is something buried on the Moon, and it's calling.
The War of the Worlds|H.G. Wells|A cylinder lands in Surrey and unscrews.
The Time Machine|H.G. Wells|Dinner guests hear about the year 802,701.
Do Androids Dream of Electric Sheep?|Philip K. Dick|He hunts replicas of people and wishes he owned a real animal.
Ready Player One|Ernest Cline|The prize is a fortune, and the quiz is all 1980s.
The Three-Body Problem|Liu Cixin|Physics stops working, and someone out there answers.
Hyperion|Dan Simmons|Seven pilgrims tell their stories on the way to a monster of blades.
Slaughterhouse-Five|Kurt Vonnegut|Billy Pilgrim has come unstuck in time.
A Wrinkle in Time|Madeleine L'Engle|Three odd ladies know where Father went. It isn't on Earth.
Leviathan Wakes|James S.A. Corey|An ice hauler answers a distress call it should have skipped.
Jurassic Park|Michael Crichton|The park's fences depend on the power staying on.
Station Eleven|Emily St. John Mandel|After the collapse, a troupe still performs Shakespeare.
Kindred|Octavia E. Butler|She is pulled back to a plantation every time he nearly dies.
Dune Messiah|Frank Herbert|He rules the galaxy, sees the future, and can't get out of it.
Children of Dune|Frank Herbert|The twins of Arrakis remember everyone they're descended from.
The Restaurant at the End of the Universe|Douglas Adams|Dinner, a talking cow, and the heat death of everything.
Life, the Universe and Everything|Douglas Adams|Killer robots from Krikkit would like the Ashes.
So Long, and Thanks for All the Fish|Douglas Adams|Earth is back, the dolphins aren't, and Arthur learns to fly.
Speaker for the Dead|Orson Scott Card|Three thousand years later, humans meet a second alien species.
Ender's Shadow|Orson Scott Card|The same Battle School, seen by its smallest, smartest soldier.
Count Zero|William Gibson|A new hacker nearly dies online, and something in the matrix saves him.
Mona Lisa Overdrive|William Gibson|A star who jacks in without a deck, and a girl who looks like her.
Foundation and Empire|Isaac Asimov|The plan covered everything except one mutant.
Second Foundation|Isaac Asimov|Somewhere across the galaxy, mind readers are hiding.
The Caves of Steel|Isaac Asimov|In a domed New York, a human policeman gets a robot partner.
The Gods Themselves|Isaac Asimov|Free energy from a parallel universe, with a catch for the Sun.
The End of Eternity|Isaac Asimov|A technician edits centuries from outside time.
Artemis|Andy Weir|A smuggler on the Moon's only city takes one job too many.
The Martian Chronicles|Ray Bradbury|Rockets keep landing on Mars, and the Martians keep dreaming.
The Illustrated Man|Ray Bradbury|His tattoos move at night, and each tells a story of rockets.
The Dispossessed|Ursula K. Le Guin|A physicist leaves an anarchist moon for its rich twin planet.
The Lathe of Heaven|Ursula K. Le Guin|Whatever he dreams becomes real, and his doctor has ideas.
Seveneves|Neal Stephenson|The Moon blows up. Humanity has about two years to leave.
The Diamond Age|Neal Stephenson|A poor girl gets a nanotech book that raises her.
Anathem|Neal Stephenson|Monks of mathematics notice a ship in orbit.
Rendezvous with Rama|Arthur C. Clarke|An enormous, empty cylinder drifts into the solar system.
Childhood's End|Arthur C. Clarke|The Overlords arrive kindly and won't show their faces.
The Fountains of Paradise|Arthur C. Clarke|An engineer wants to build an elevator to orbit.
The Invisible Man|H.G. Wells|A scientist finds the formula and not the way back.
The First Men in the Moon|H.G. Wells|A gravity-proof sphere, and insects living underneath the craters.
Ubik|Philip K. Dick|After the explosion on the Moon, time itself starts going stale.
The Man in the High Castle|Philip K. Dick|The Axis won, and somebody has written a novel where it didn't.
A Scanner Darkly|Philip K. Dick|An undercover agent in a scramble suit is told to watch himself.
Flow My Tears, the Policeman Said|Philip K. Dick|A genetically engineered star wakes up where no one has heard of him.
Armada|Ernest Cline|The spaceship from his favorite video game is hovering over school.
The Dark Forest|Liu Cixin|The alien fleet is four centuries out and can hear everything.
Death's End|Liu Cixin|Humanity gets a truce, then runs out of dimensions.
Ball Lightning|Liu Cixin|A physicist hunts glowing spheres that turn out to be enormous electrons.
The Fall of Hyperion|Dan Simmons|The pilgrims reach the tombs, and interstellar war reaches them.
Cat's Cradle|Kurt Vonnegut|One crystal of ice-nine could freeze every ocean.
The Sirens of Titan|Kurt Vonnegut|The richest man in America is shipped to Mars, Mercury, and beyond.
Caliban's War|James S.A. Corey|Something without a spacesuit attacks the marines on Ganymede.
Abaddon's Gate|James S.A. Corey|An alien ring opens past Uranus, and everyone sends ships.
The Andromeda Strain|Michael Crichton|A satellite comes down carrying something that isn't from here.
Sphere|Michael Crichton|A spaceship on the ocean floor, three hundred years old and American.
The Lost World|Michael Crichton|There was a second island, and nobody turned off the cloning.
Parable of the Sower|Octavia E. Butler|In a burning 2020s California, a teenager walks north with a new faith.
Dawn|Octavia E. Butler|She wakes on an alien ship, and they want to trade genes.
Stranger in a Strange Land|Robert A. Heinlein|A human raised by Martians comes home and doesn't get it.
Starship Troopers|Robert A. Heinlein|Powered armor, drop capsules, and a war with the Bugs.
The Moon Is a Harsh Mistress|Robert A. Heinlein|Lunar colonists and a joking computer start a revolution.
Brave New World|Aldous Huxley|Babies come from bottles, and happiness comes in tablets.
Nineteen Eighty-Four|George Orwell|The telescreen is watching, and the clocks strike thirteen.
We|Yevgeny Zamyatin|In a city of glass, a spaceship builder named D-503 starts a diary.
Twenty Thousand Leagues Under the Sea|Jules Verne|The sea monster is made of riveted steel and has a captain.
Journey to the Center of the Earth|Jules Verne|A professor goes down a volcano and finds an ocean.
From the Earth to the Moon|Jules Verne|A gun club with nothing to shoot builds a very large cannon.
Solaris|Stanisław Lem|The planet's ocean thinks, and it sends the crew visitors.
Roadside Picnic|Arkady & Boris Strugatsky|Aliens stopped here briefly. Scavengers sneak in for the litter.
The Forever War|Joe Haldeman|Near light speed, each tour of duty costs centuries at home.
Flowers for Algernon|Daniel Keyes|An experiment triples a man's IQ. The mouse went first.
A Canticle for Leibowitz|Walter M. Miller Jr.|Monks after the atomic war guard a holy shopping list.
The Stars My Destination|Alfred Bester|Marooned in space, he learns to teleport for revenge.
Gateway|Frederik Pohl|Alien ships on autopilot. Some come back rich, some don't come back.
Ringworld|Larry Niven|Two humans and two aliens crash on a hoop built around a star.
To Say Nothing of the Dog|Connie Willis|A time-lagged historian is sent to Victorian England to rest.
The Warrior's Apprentice|Lois McMaster Bujold|Fails the army entrance test, accidentally acquires a space fleet.
Consider Phlebas|Iain M. Banks|A shape-changer hunts a lost machine Mind in a galactic war.
The Player of Games|Iain M. Banks|The Culture's best player is sent to an empire run by a game.
Revelation Space|Alastair Reynolds|An archaeologist, a lighthugger, and whatever keeps killing civilizations.
A Fire Upon the Deep|Vernor Vinge|Researchers wake a superintelligence at the edge of the galaxy.
Red Mars|Kim Stanley Robinson|One hundred colonists, and no agreement about terraforming.
Old Man's War|John Scalzi|At seventy-five you can enlist, and they give you a new green body.
Redshirts|John Scalzi|The junior crew of a starship notice who dies on away missions.
Ancillary Justice|Ann Leckie|She used to be a starship. Now she's one body with a grudge.
All Systems Red|Martha Wells|A security robot hacks itself free and mostly watches serials.
The Long Way to a Small, Angry Planet|Becky Chambers|A patched-up ship and a mixed-species crew drill wormholes.
A Memory Called Empire|Arkady Martine|An ambassador carries her predecessor's memories in an implant.
The Day of the Triffids|John Wyndham|Everyone watched the green meteors, and then the plants started walking.
`), T(`
Dracula|Bram Stoker|The Count is buying property in England.
Frankenstein|Mary Shelley|A student makes a man and runs out of the room.
It|Stephen King|Every twenty-seven years, something in the drains gets hungry.
The Shining|Stephen King|Winter caretaker wanted. Quiet hotel. Lovely hedges.
Pet Sematary|Stephen King|The ground beyond the path gives things back wrong.
Carrie|Stephen King|They shouldn't have laughed at prom.
Misery|Stephen King|His biggest fan has some notes.
The Exorcist|William Peter Blatty|The girl upstairs isn't herself.
The Haunting of Hill House|Shirley Jackson|Whatever walks there walks alone. Four guests join it.
We Have Always Lived in the Castle|Shirley Jackson|Two sisters, a locked house, and the sugar bowl.
The Turn of the Screw|Henry James|The governess sees someone on the tower.
The Strange Case of Dr Jekyll and Mr Hyde|Robert Louis Stevenson|A respectable doctor leaves everything to a brute.
Bird Box|Josh Malerman|Whatever you do, keep the blindfold on.
House of Leaves|Mark Z. Danielewski|The hallway is longer on the inside.
The Silence of the Lambs|Thomas Harris|The trainee needs advice. The doctor is behind glass.
Psycho|Robert Bloch|The motel has vacancies, and the owner has a mother.
Rosemary's Baby|Ira Levin|The neighbors are so helpful about the pregnancy.
The Amityville Horror|Jay Anson|A bargain house. They lasted twenty-eight days.
Interview with the Vampire|Anne Rice|A pale man agrees to tell his life into a tape recorder.
Mexican Gothic|Silvia Moreno-Garcia|The wallpaper in that mansion is moving.
Hell House|Richard Matheson|Four people are paid to spend a week inside.
The Call of Cthulhu|H.P. Lovecraft|In a sunken city, something dreams.
The Woman in Black|Susan Hill|A solicitor sorts papers in a house the tide cuts off.
Salem's Lot|Stephen King|The town is getting quieter after sunset.
Cujo|Stephen King|A stalled car, a hot day, and a very sick Saint Bernard.
Christine|Stephen King|A red 1958 Plymouth, and it is jealous.
Desperation|Stephen King|The policeman in the desert town isn't a man any more.
Doctor Sleep|Stephen King|Danny grew up, and something is feeding on children like him.
Gerald's Game|Stephen King|She's handcuffed to the bed, and someone is standing in the corner.
Needful Things|Stephen King|The new shop has just what you want. The price is a small prank.
Night Shift|Stephen King|Rats, haunted laundry machines, and children in the corn.
Bag of Bones|Stephen King|The magnets on the widower's fridge keep moving.
Revival|Stephen King|A lapsed preacher uses electricity to look behind death. Don't.
Skeleton Crew|Stephen King|A mist rolls over the supermarket, and there are things in it.
The Dark Half|Stephen King|A writer buries his pen name, and it digs itself out.
Thinner|Richard Bachman|A curse, one word long, and the weight won't stop coming off.
The Hellbound Heart|Clive Barker|He solves the puzzle box, and the Cenobites come for him.
Books of Blood|Clive Barker|Wherever you open them, they're red.
The Damnation Game|Clive Barker|A gambler once beat the Devil's kind of man, and now he's collecting.
Ghost Story|Peter Straub|Four old men tell each other tales to avoid telling one.
Shadowland|Peter Straub|Two boys spend the summer with a magician whose tricks bleed.
Phantoms|Dean Koontz|A ski town is found empty, with dinner still on the table.
Intensity|Dean Koontz|She hides under the bed while a killer works through the house.
Watchers|Dean Koontz|A very clever dog has escaped, and so has the thing that hates it.
I Am Legend|Richard Matheson|Every night they call his name outside the house. They're vampires.
A Stir of Echoes|Richard Matheson|Hypnotized at a party, he can't stop seeing the dead woman.
The Lottery|Shirley Jackson|The whole village gathers on a sunny morning, with stones.
At the Mountains of Madness|H.P. Lovecraft|Explorers find a city under the ice, and it isn't quite empty.
The Shadow over Innsmouth|H.P. Lovecraft|The people of that seaside town don't blink.
The Dunwich Horror|H.P. Lovecraft|Something too big for the farmhouse has got loose.
The Fall of the House of Usher|Edgar Allan Poe|His sister is in the vault, and she's knocking.
The Tell-Tale Heart|Edgar Allan Poe|The old man is under the floorboards, and he's getting louder.
The Masque of the Red Death|Edgar Allan Poe|A locked abbey, a costume ball, and one uninvited guest.
The Vampire Lestat|Anne Rice|The undead's worst brat wakes up and starts a rock band.
The Queen of the Damned|Anne Rice|The mother of all vampires gets up off her throne.
Carmilla|Sheridan Le Fanu|The lovely houseguest sleeps all day, and Laura is growing pale.
The Vampyre|John Polidori|Lord Ruthven is charming, pale, and made him promise not to tell.
The Picture of Dorian Gray|Oscar Wilde|He stays beautiful. The thing in the attic does not.
The Castle of Otranto|Horace Walpole|A giant helmet falls from the sky and crushes the bridegroom.
Ghost Stories of an Antiquary|M.R. James|A scholar blows an old whistle, and something in a sheet answers.
The King in Yellow|Robert W. Chambers|Anyone who reads the play's second act goes mad.
The Great God Pan|Arthur Machen|A doctor opens a girl's mind to the unseen, and it gets in.
The Willows|Algernon Blackwood|Two canoeists camp on an island where the trees move closer.
The House on the Borderland|William Hope Hodgson|A recluse, a pit, and swine-things at the windows.
The Monkey's Paw|W.W. Jacobs|Three wishes, and something is knocking at the door.
Red Dragon|Thomas Harris|To catch a monster he must ask advice from a worse one.
My Best Friend's Exorcism|Grady Hendrix|It's 1988, and something has possessed Gretchen.
Horrorstör|Grady Hendrix|The flat-pack furniture store is haunted after closing.
The Southern Book Club's Guide to Slaying Vampires|Grady Hendrix|The new neighbor can't come in unless he's asked.
How to Sell a Haunted House|Grady Hendrix|Mom's puppets do not want to move out.
The Final Girl Support Group|Grady Hendrix|Survivors of slasher massacres meet weekly, until one is missing.
A Head Full of Ghosts|Paul Tremblay|A reality show films the exorcism of Merry's sister.
The Cabin at the End of the World|Paul Tremblay|Four strangers with homemade weapons ask a family for a sacrifice.
Heart-Shaped Box|Joe Hill|A rock star buys a dead man's suit online, and the dead man comes with it.
NOS4A2|Joe Hill|He drives children to Christmasland. They grow more teeth.
Horns|Joe Hill|He wakes with horns, and people confess their worst to him.
The Only Good Indians|Stephen Graham Jones|Four men killed an elk they shouldn't have, and she's back.
My Heart Is a Chainsaw|Stephen Graham Jones|A slasher fan sees the signs. There's blood in the lake.
Let the Right One In|John Ajvide Lindqvist|The girl next door isn't cold, isn't a girl, and can't enter uninvited.
Ring|Koji Suzuki|Watch the tape, and you have seven days.
Malorie|Josh Malerman|Years on, the blindfolds are still on. The creatures are still out there.
They Thirst|Robert McCammon|Vampires take Los Angeles one coffin at a time.
The Keep|F. Paul Wilson|Soldiers pry a cross from a castle wall, and it lets something out.
The Rats|James Herbert|They've grown big under London, and they've tasted people.
The Manitou|Graham Masterton|The lump on her neck is a medicine man being reborn.
Burnt Offerings|Robert Marasco|A cheap summer mansion that heals as its tenants sicken.
The Sentinel|Jeffrey Konvitz|The priest on the top floor guards the way into Hell.
The Omen|David Seltzer|The ambassador's adopted little boy has a birthmark: 666.
Harvest Home|Thomas Tryon|A quaint village keeps the old ways, and the corn needs feeding.
The Other|Thomas Tryon|Twin boys, one good and one evil, and a pitchfork in the hay.
Suffer the Children|John Saul|A century after the first, children vanish at the cliff again.
The Ritual|Adam Nevill|Four hikers take a shortcut, and something old hangs up its kills.
Summer of Night|Dan Simmons|A bell is tolling in the school, and the dead soldier walks.
The Terror|Dan Simmons|Two ships locked in Arctic ice, and a beast that hunts the crews.
The Ruins|Scott Smith|The villagers won't let them off the hill. The vines are hungry.
The Troop|Nick Cutter|A starving stranger reaches the scout camp, full of worms.
What Moves the Dead|T. Kingfisher|The hares around the Usher house walk wrong, full of fungus.
The Twisted Ones|T. Kingfisher|Clearing out Grandma's house, she meets a thing of bones and stones.
Dark Matter: A Ghost Story|Michelle Paver|One man winters in the Arctic dark, and somebody stands outside the hut.
The Hunger|Alma Katsu|The Donner Party is being followed by something that bites.
`), T(`
Charlotte's Web|E.B. White|Some pig, and the friend who said so.
Matilda|Roald Dahl|Very small, very clever, and done with the headmistress.
Charlie and the Chocolate Factory|Roald Dahl|Five golden tickets and one very strange tour.
James and the Giant Peach|Roald Dahl|He moves into some fruit and floats to New York.
The BFG|Roald Dahl|A giant who blows dreams through bedroom windows.
The Cat in the Hat|Dr. Seuss|It's raining, Mother is out, and something is at the door.
Green Eggs and Ham|Dr. Seuss|Not in a box. Not with a fox.
The Lorax|Dr. Seuss|He speaks for the trees.
Where the Wild Things Are|Maurice Sendak|Sent to bed without supper, Max sails off and becomes king.
Goodnight Moon|Margaret Wise Brown|A bunny says good night to everything in the room.
The Very Hungry Caterpillar|Eric Carle|One apple, two pears, three plums, and a stomachache.
Winnie-the-Pooh|A.A. Milne|A bear of very little brain, stuck in a doorway.
Peter Pan|J.M. Barrie|Second star to the right, and never, ever growing up.
Alice's Adventures in Wonderland|Lewis Carroll|She follows a rabbit who is late.
The Little Prince|Antoine de Saint-Exupéry|A pilot crashes in the desert and is asked to draw a sheep.
The Tale of Peter Rabbit|Beatrix Potter|He was told to stay out of Mr. McGregor's garden.
The Giving Tree|Shel Silverstein|A boy keeps asking. The tree keeps saying yes.
Diary of a Wimpy Kid|Jeff Kinney|It's a journal, not a diary. He wants that clear.
Captain Underpants|Dav Pilkey|Two boys hypnotize the principal into tights.
Curious George|H.A. Rey & Margret Rey|A good little monkey who touches everything.
If You Give a Mouse a Cookie|Laura Numeroff|He'll want milk. Then a straw. Then it's your whole day.
The Polar Express|Chris Van Allsburg|A train stops outside the house on Christmas Eve.
Paddington|Michael Bond|Please look after this one. He likes marmalade.
The Secret Garden|Frances Hodgson Burnett|A sour little girl finds a key and a locked door.
Fantastic Mr Fox|Roald Dahl|Three mean farmers, one clever digger.
The Witches|Roald Dahl|They wear gloves and wigs, and they want every child turned into a mouse.
The Twits|Roald Dahl|A beastly couple, a glass eye, and worms in the spaghetti.
George's Marvellous Medicine|Roald Dahl|He stirs up the whole house in a pot and gives Grandma a spoonful.
Danny, the Champion of the World|Roald Dahl|A boy, his dad, and a great many sleepy pheasants.
Esio Trot|Roald Dahl|Mr. Hoppy, a lady downstairs, and a great many tortoises.
How the Grinch Stole Christmas!|Dr. Seuss|His heart is two sizes too small, and the Whos won't stop singing.
One Fish, Two Fish, Red Fish, Blue Fish|Dr. Seuss|Some are sad, some are glad, and one has a little car.
Fox in Socks|Dr. Seuss|Mr. Knox would like the tongue twisters to stop.
Oh, the Places You'll Go!|Dr. Seuss|A small person in yellow sets off, with balloons and a few setbacks.
Horton Hears a Who!|Dr. Seuss|An elephant guards a whole town on a clover.
Hop on Pop|Dr. Seuss|The simplest rhymes there are, and one squashed father.
Stuart Little|E.B. White|The family's second son is two inches tall and drives a tiny car.
The Trumpet of the Swan|E.B. White|A swan who can't honk learns the trumpet.
The Grouchy Ladybug|Eric Carle|She wants to fight everyone, up to and including a whale.
Brown Bear, Brown Bear, What Do You See?|Bill Martin Jr.|A purple cat, a blue horse, and everyone is looking at someone.
In the Night Kitchen|Maurice Sendak|Mickey falls out of bed and into the cake batter.
Chicken Soup with Rice|Maurice Sendak|One warm bowl for every month of the year.
The Runaway Bunny|Margaret Wise Brown|He'll be a fish, a rock, a sailboat. Mother will follow.
The House at Pooh Corner|A.A. Milne|Enter Tigger, who bounces, and a game with sticks.
When We Were Very Young|A.A. Milne|Rhymes for Christopher Robin, who goes hoppity.
Through the Looking-Glass|Lewis Carroll|Alice climbs through the mirror into a game of chess.
The Tale of Squirrel Nutkin|Beatrix Potter|A cheeky red squirrel teases an owl with riddles.
The Tale of Jemima Puddle-Duck|Beatrix Potter|A trusting duck meets a gentleman with sandy whiskers.
The Tailor of Gloucester|Beatrix Potter|He's ill at Christmas, and the mice take up their needles.
Where the Sidewalk Ends|Shel Silverstein|Silly poems about a crocodile's dentist and a mountain of garbage.
A Light in the Attic|Shel Silverstein|More silly poems, and what to do with a polar bear in the fridge.
The Missing Piece|Shel Silverstein|A circle rolls along, looking for its wedge and singing.
Rodrick Rules|Jeff Kinney|The wimpy kid's big brother knows his secret from summer.
Dog Man|Dav Pilkey|Head of a dog, body of a cop, enemy of Petey the cat.
If You Give a Moose a Muffin|Laura Numeroff|He'll want jam, and then he'll want to put on a puppet show.
Jumanji|Chris Van Allsburg|Two bored children, one board game, and a lion in the living room.
Paddington Helps Out|Michael Bond|A bear in a duffle coat goes to the laundry and an auction.
A Little Princess|Frances Hodgson Burnett|Sent to the school attic, she still imagines herself royal.
The Gruffalo|Julia Donaldson|A mouse invents a monster and then bumps into it.
Room on the Broom|Julia Donaldson|A kind witch keeps giving animals a ride.
Stick Man|Julia Donaldson|He only wants to get home to the family tree.
Zog|Julia Donaldson|A clumsy young dragon wants a gold star from teacher.
The Snowy Day|Ezra Jack Keats|Peter in his red snowsuit, and a snowball in his pocket.
Make Way for Ducklings|Robert McCloskey|A policeman stops Boston traffic for a family of eight.
Blueberries for Sal|Robert McCloskey|Kuplink, kuplank, kuplunk, and a bear cub on the same hill.
Mike Mulligan and His Steam Shovel|Virginia Lee Burton|Mary Anne digs a cellar in a day and forgets to leave a way out.
The Little House|Virginia Lee Burton|A cottage on a hill watches a city grow around her.
The Little Engine That Could|Watty Piper|A small blue train, a steep hill, and a lot of toys to deliver.
Harold and the Purple Crayon|Crockett Johnson|He draws himself a moon, a path, and nine kinds of pie.
Corduroy|Don Freeman|A toy bear in a department store looks for his lost button.
Madeline|Ludwig Bemelmans|Twelve little girls in two straight lines, and the smallest one.
The Story of Ferdinand|Munro Leaf|A bull who would rather sit and smell the flowers.
Swimmy|Leo Lionni|Little fish swim together in the shape of a big one.
Frederick|Leo Lionni|The other mice gather corn. He gathers colors for winter.
The Rainbow Fish|Marcus Pfister|He gives away his shiny scales, one by one.
Don't Let the Pigeon Drive the Bus!|Mo Willems|Please? Just once around the block?
Knuffle Bunny|Mo Willems|Trixie can't talk yet, and something was left at the laundromat.
I Want My Hat Back|Jon Klassen|A bear asks everyone. One rabbit answers too quickly.
The Day the Crayons Quit|Drew Daywalt|Red is tired, Beige is bored, and Peach has no wrapper.
We're Going on a Bear Hunt|Michael Rosen|Grass, mud, a snowstorm, and then straight back home to bed.
Guess How Much I Love You|Sam McBratney|Two hares measure it in arms, hops, and the moon.
Cloudy with a Chance of Meatballs|Judi Barrett|In Chewandswallow the weather is served three times a day.
The True Story of the Three Little Pigs|Jon Scieszka|The wolf explains he just had a cold and needed some sugar.
Clifford the Big Red Dog|Norman Bridwell|Emily Elizabeth's puppy is taller than her house.
Amelia Bedelia|Peggy Parish|Told to dress the chicken, the maid makes it trousers.
Frog and Toad Are Friends|Arnold Lobel|One waits for a letter, and the other sends it by snail.
Ramona Quimby, Age 8|Beverly Cleary|Third grade, a raw egg on the head, and a silent reading hour.
The Mouse and the Motorcycle|Beverly Cleary|Ralph rides a toy bike through the hotel. It goes when you say pb-pb-b-b.
Pippi Longstocking|Astrid Lindgren|Red braids, a horse on the porch, and no bedtime.
Mary Poppins|P.L. Travers|The new nanny slides up the banister.
The Wind in the Willows|Kenneth Grahame|Mole, Ratty, Badger, and a toad who shouldn't drive.
The Borrowers|Mary Norton|A tiny family lives under the clock and takes your safety pins.
The Phantom Tollbooth|Norton Juster|A bored boy drives through, and a watchdog goes tick.
The Boxcar Children|Gertrude Chandler Warner|Four orphans set up house in an old red train car.
Dinosaurs Before Dark|Mary Pope Osborne|Jack and Annie point at a page in the tree house, and it spins.
Harriet the Spy|Louise Fitzhugh|Her classmates have found the notebook. And read it.
Sideways Stories from Wayside School|Louis Sachar|They meant to build it one story high with thirty classrooms in a row.
The Wonderful Wizard of Oz|L. Frank Baum|A girl, her little dog, and a road of yellow brick.
The Adventures of Pinocchio|Carlo Collodi|A naughty puppet who would like to be a real boy.
Mr. Tickle|Roger Hargreaves|He has extraordinarily long arms and a good idea.
`), T(`
The Diary of a Young Girl|Anne Frank|Two years behind a bookcase in Amsterdam.
I Know Why the Caged Bird Sings|Maya Angelou|A girl in Arkansas goes silent, then finds her voice.
Long Walk to Freedom|Nelson Mandela|From a village, to an island cell, to the presidency.
The Autobiography of Malcolm X|Malcolm X & Alex Haley|Street hustler, prisoner, preacher, pilgrim.
Steve Jobs|Walter Isaacson|The garage, the turtleneck, and the temper.
Becoming|Michelle Obama|From the South Side of Chicago to a very famous house.
Educated|Tara Westover|She never set foot in a classroom until seventeen.
The Glass Castle|Jeannette Walls|Her parents had big plans and no groceries.
Born a Crime|Trevor Noah|His parents' marriage was against the law.
Into the Wild|Jon Krakauer|He gave away his savings and walked into Alaska.
Wild|Cheryl Strayed|Eleven hundred miles in boots one size too small.
When Breath Becomes Air|Paul Kalanithi|A surgeon reads his own scan.
Angela's Ashes|Frank McCourt|A wet, hungry childhood in Limerick, told with jokes.
Kitchen Confidential|Anthony Bourdain|A chef tells you not to order the fish on Monday.
Alexander Hamilton|Ron Chernow|An orphan from the Caribbean writes like he's running out of time.
Einstein: His Life and Universe|Walter Isaacson|A patent clerk with wild hair bends light.
Leonardo da Vinci|Walter Isaacson|He left a lot unfinished, including a famous smile.
Open|Andre Agassi|A champion admits he hates the game.
Shoe Dog|Phil Knight|He sold sneakers out of the trunk of a car.
I Am Malala|Malala Yousafzai|The girl who stood up for going to school.
Just Kids|Patti Smith|Two broke artists and the Chelsea Hotel.
Night|Elie Wiesel|A boy from Sighet remembers what he was told to forget.
Unbroken|Laura Hillenbrand|An Olympic runner, a raft, and forty-seven days at sea.
Bossypants|Tina Fey|How to run a comedy show while eating a sandwich.
Benjamin Franklin: An American Life|Walter Isaacson|Printer, flirt, and scientist who signed everything that mattered.
Elon Musk|Walter Isaacson|Two years following a man with rockets, cars, and moods.
The Code Breaker|Walter Isaacson|Jennifer Doudna, from a volcanic island girlhood to the Nobel Prize.
Washington: A Life|Ron Chernow|The man behind the dentures and the dollar bill.
Grant|Ron Chernow|A clerk in his father's store at thirty-nine, president at forty-six.
Titan|Ron Chernow|John D. Rockefeller, who gave away dimes and kept the oil.
John Adams|David McCullough|A stout, stubborn lawyer and the letters to his wife, Abigail.
Truman|David McCullough|The haberdasher from Missouri who found himself president.
The Power Broker|Robert A. Caro|Robert Moses was never elected, and he built New York.
The Path to Power|Robert A. Caro|Lyndon Johnson's youth, from the Hill Country to Congress.
Peter the Great|Robert K. Massie|A nearly seven-foot tsar works in a shipyard under a false name.
Catherine the Great|Robert K. Massie|A minor German princess becomes empress of Russia.
Nicholas and Alexandra|Robert K. Massie|The last tsar, his wife, and a son who couldn't stop bleeding.
Marie Antoinette: The Journey|Antonia Fraser|From fourteen-year-old bride to the scaffold.
Cleopatra: A Life|Stacy Schiff|What's left of her once you clear away the snake and the gossip.
Churchill: Walking with Destiny|Andrew Roberts|One life, two wars, and several thousand cigars.
Napoleon: A Life|Andrew Roberts|A Corsican corporal in his own thirty-three thousand letters.
American Prometheus|Kai Bird & Martin J. Sherwin|Oppenheimer's rise, his bomb, and his hearing.
A Beautiful Mind|Sylvia Nasar|John Nash: a genius, an illness, and a Nobel Prize.
Alan Turing: The Enigma|Andrew Hodges|The shy mathematician who cracked the code and was punished for love.
The Immortal Life of Henrietta Lacks|Rebecca Skloot|The woman whose cells never died, and the family never told.
Is Everyone Hanging Out Without Me?|Mindy Kaling|The office's chattiest writer on growing up and best friends.
Yes Please|Amy Poehler|Improv, motherhood, and advice from a comedian in a good mood.
Born Standing Up|Steve Martin|From the Disneyland magic shop to stadiums, and why he stopped.
Dreams from My Father|Barack Obama|A son goes to Kenya to learn about the man who left.
A Promised Land|Barack Obama|A president remembers the campaign and the first term.
Gather Together in My Name|Maya Angelou|Seventeen, with a baby, and looking for work in California.
Born to Run|Bruce Springsteen|A Jersey boy, a guitar, and a difficult father.
Chronicles: Volume One|Bob Dylan|He remembers Greenwich Village and leaves out what you'd expect.
Life|Keith Richards|He remembers more of the Rolling Stones than you'd think.
Me|Elton John|Reginald from Pinner, some glasses, and no filter.
Cash: The Autobiography|Johnny Cash|The Man in Black on cotton fields, pills, and June.
The Woman in Me|Britney Spears|A pop star tells her side after thirteen years under control.
I'm Glad My Mom Died|Jennette McCurdy|A child actor on the parent who wanted it more.
Friends, Lovers, and the Big Terrible Thing|Matthew Perry|The funny one was not all right.
Spare|Prince Harry|The younger brother writes it all down.
Greenlights|Matthew McConaughey|Thirty-five years of diaries, taken to the desert and edited. All right.
Finding Me|Viola Davis|From a condemned building in Rhode Island to the stage.
Will|Will Smith|A West Philadelphia kid, born and raised, on being liked.
The Storyteller|Dave Grohl|The drummer from Nirvana starts again with a guitar.
Acid for the Children|Flea|A wild Los Angeles boyhood, ending just as the band begins.
Crying in H Mart|Michelle Zauner|She mourns her mother in the aisles of a Korean grocery.
Persepolis|Marjane Satrapi|She drew her own childhood in revolutionary Iran.
Fun Home|Alison Bechdel|A cartoonist draws her father, his secret, and the funeral parlor.
The Year of Magical Thinking|Joan Didion|Her husband dies at dinner. She keeps his shoes.
Running with Scissors|Augusten Burroughs|His mother gave him to her psychiatrist.
Eat, Pray, Love|Elizabeth Gilbert|After her divorce: Italy, India, and Indonesia.
The Liars' Club|Mary Karr|An East Texas childhood with two drinkers and a lot of tall tales.
This Boy's Life|Tobias Wolff|He forges his way out of his stepfather's house.
The Color of Water|James McBride|A Black son tells his white mother's story. Twelve kids, no answers.
Black Boy|Richard Wright|Growing up hungry in Mississippi, with a forged library note.
Narrative of the Life of Frederick Douglass|Frederick Douglass|Born a slave, he learned to read and wrote his own way out.
Twelve Years a Slave|Solomon Northup|A free violinist is drugged, kidnapped, and sold.
Up from Slavery|Booker T. Washington|Born in bondage, he walked to school and then built one.
The Story of My Life|Helen Keller|Water on one hand, a word spelled into the other.
The Story of My Experiments with Truth|Mohandas K. Gandhi|A shy lawyer tests himself, from diet to disobedience.
If This Is a Man|Primo Levi|A young chemist from Turin recalls his year in Auschwitz.
Speak, Memory|Vladimir Nabokov|A lost Russian boyhood, pinned like a butterfly.
A Moveable Feast|Ernest Hemingway|The author remembers being young, poor, and married in Paris.
Down and Out in Paris and London|George Orwell|He washed dishes, slept in shelters, and took notes.
Out of Africa|Isak Dinesen|A Danish baroness remembers her coffee farm in Kenya.
All Creatures Great and Small|James Herriot|A young vet remembers Yorkshire, arm-deep in cows.
My Family and Other Animals|Gerald Durrell|A naturalist remembers Corfu, his brothers, and scorpions in a matchbox.
Surely You're Joking, Mr. Feynman!|Richard P. Feynman|A physicist recalls picking locks and playing bongos.
I Am Zlatan Ibrahimović|Zlatan Ibrahimović|From bike thief to striker, in his own humble opinion.
Tender at the Bone|Ruth Reichl|A food critic on growing up with a mother who served spoiled meat.
On Writing|Stephen King|The horror novelist tells how he got started, and about the van.
Into Thin Air|Jon Krakauer|A climber's own account of the worst day he saw on Everest.
Galileo's Daughter|Dava Sobel|An astronomer's life, through the letters of a cloistered nun.
Virginia Woolf|Hermione Lee|The writer's life, with the diaries, the sister, and the river.
The Life of Samuel Johnson|James Boswell|A friend follows the great talker around with a notebook.
Parallel Lives|Plutarch|Famous Greeks and Romans, told in matching pairs.
The Autobiography of Benvenuto Cellini|Benvenuto Cellini|A Renaissance goldsmith boasts about his art and his stabbings.
Frederick Douglass: Prophet of Freedom|David W. Blight|The escaped slave who became the century's great orator.
King: A Life|Jonathan Eig|Martin Luther King Jr., the man and the FBI's recordings of him.
Ali: A Life|Jonathan Eig|The champ, from a stolen bicycle to the last bell.
`)];
