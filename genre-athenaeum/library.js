// Real books only. One line each: title | author | a line for the back cover (written for this game).
// Order of the blocks matches genres.js.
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
`)];
