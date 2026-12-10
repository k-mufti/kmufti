// Imposter's secret words, by category. Each entry is a pair of close
// cousins: a classic round deals one of the two to everyone but the
// imposter; an undercover round deals one to the crew and the other to the
// undercover player, who doesn't know their word is the odd one out.
// Shared by the server (which deals) and the page (which lists the
// categories).

export const CATEGORIES = [
  {
    id: "food", name: "Food",
    pairs: [
      ["Pizza", "Flatbread"], ["Burger", "Sandwich"], ["Sushi", "Poke bowl"], ["Taco", "Burrito"],
      ["Pancakes", "Waffles"], ["Spaghetti", "Ramen"], ["Fries", "Onion rings"], ["Donut", "Bagel"],
      ["Ice cream", "Frozen yogurt"], ["Popcorn", "Chips"], ["Hot dog", "Corn dog"], ["Salad", "Coleslaw"],
      ["Cupcake", "Muffin"], ["Croissant", "Pretzel"], ["Steak", "Ribs"], ["Mac and cheese", "Lasagna"],
      ["Chocolate", "Caramel"], ["Omelette", "Scrambled eggs"], ["Dumplings", "Spring rolls"], ["Nachos", "Quesadilla"],
      ["Cheesecake", "Tiramisu"], ["Fried chicken", "Chicken nuggets"], ["Soup", "Stew"], ["Grilled cheese", "Toastie"],
      ["Watermelon", "Pineapple"], ["Avocado toast", "Bruschetta"], ["Cereal", "Oatmeal"], ["Shawarma", "Gyro"],
    ],
  },
  {
    id: "drinks", name: "Drinks",
    pairs: [
      ["Coffee", "Tea"], ["Bubble tea", "Smoothie"], ["Lemonade", "Iced tea"], ["Hot chocolate", "Chai latte"],
      ["Orange juice", "Apple juice"], ["Milkshake", "Frappuccino"], ["Energy drink", "Soda"], ["Sparkling water", "Tonic water"],
      ["Espresso", "Cold brew"], ["Coconut water", "Sports drink"], ["Matcha", "Green tea"], ["Root beer", "Cream soda"],
    ],
  },
  {
    id: "animals", name: "Animals",
    pairs: [
      ["Dog", "Wolf"], ["Cat", "Lion"], ["Penguin", "Puffin"], ["Shark", "Dolphin"], ["Giraffe", "Zebra"],
      ["Elephant", "Rhino"], ["Owl", "Bat"], ["Frog", "Toad"], ["Snake", "Lizard"], ["Bee", "Wasp"],
      ["Horse", "Donkey"], ["Monkey", "Gorilla"], ["Turtle", "Tortoise"], ["Octopus", "Squid"], ["Kangaroo", "Koala"],
      ["Rabbit", "Hamster"], ["Eagle", "Hawk"], ["Butterfly", "Moth"], ["Panda", "Polar bear"], ["Crab", "Lobster"],
      ["Flamingo", "Peacock"], ["Cow", "Goat"], ["Sloth", "Raccoon"], ["Whale", "Seal"], ["Pigeon", "Seagull"],
    ],
  },
  {
    id: "places", name: "Places",
    pairs: [
      ["Beach", "Pool"], ["Airport", "Train station"], ["Hospital", "Pharmacy"], ["Library", "Bookstore"],
      ["Gym", "Yoga studio"], ["Cinema", "Theater"], ["Zoo", "Aquarium"], ["Supermarket", "Mall"],
      ["Classroom", "Office"], ["Church", "Museum"], ["Casino", "Arcade"], ["Camping", "Cabin"],
      ["Amusement park", "Water park"], ["Restaurant", "Food truck"], ["Hotel", "Hostel"], ["Prison", "Police station"],
      ["Farm", "Garden"], ["Bakery", "Coffee shop"], ["Stadium", "Arena"], ["Space station", "Submarine"],
      ["Wedding", "Prom"], ["Laundromat", "Car wash"], ["Hair salon", "Nail salon"], ["Volcano", "Desert"],
    ],
  },
  {
    id: "jobs", name: "Jobs",
    pairs: [
      ["Doctor", "Nurse"], ["Chef", "Baker"], ["Teacher", "Principal"], ["Pilot", "Flight attendant"],
      ["Firefighter", "Lifeguard"], ["Police officer", "Security guard"], ["Dentist", "Barber"], ["Lawyer", "Judge"],
      ["Astronaut", "Scientist"], ["Plumber", "Electrician"], ["Influencer", "Streamer"], ["Photographer", "Painter"],
      ["DJ", "Singer"], ["Magician", "Clown"], ["Farmer", "Gardener"], ["Mail carrier", "Delivery driver"],
      ["Waiter", "Bartender"], ["Vet", "Zookeeper"], ["Architect", "Builder"], ["Detective", "Spy"],
    ],
  },
  {
    id: "home", name: "Around the house",
    pairs: [
      ["Couch", "Bed"], ["Toothbrush", "Hairbrush"], ["Fridge", "Freezer"], ["Microwave", "Oven"],
      ["Pillow", "Blanket"], ["Mirror", "Window"], ["Lamp", "Candle"], ["Shower", "Bathtub"],
      ["Remote", "Phone charger"], ["Vacuum", "Broom"], ["Toaster", "Kettle"], ["Fork", "Spoon"],
      ["Doorbell", "Alarm clock"], ["Washing machine", "Dishwasher"], ["Curtains", "Blinds"], ["Rug", "Doormat"],
      ["Scissors", "Knife"], ["Umbrella", "Raincoat"], ["Keys", "Wallet"], ["Trash can", "Recycling bin"],
    ],
  },
  {
    id: "sports", name: "Sports & games",
    pairs: [
      ["Soccer", "Rugby"], ["Basketball", "Volleyball"], ["Tennis", "Badminton"], ["Baseball", "Cricket"],
      ["Golf", "Mini golf"], ["Boxing", "Wrestling"], ["Skiing", "Snowboarding"], ["Surfing", "Skateboarding"],
      ["Swimming", "Diving"], ["Chess", "Checkers"], ["Bowling", "Darts"], ["Hide and seek", "Tag"],
      ["Poker", "Blackjack"], ["Ping pong", "Air hockey"], ["Karate", "Fencing"], ["Marathon", "Sprint"],
      ["Video games", "Board games"], ["Ice hockey", "Figure skating"], ["Yoga", "Pilates"], ["Rock climbing", "Hiking"],
    ],
  },
  {
    id: "school", name: "School",
    pairs: [
      ["Homework", "Exam"], ["Pencil", "Pen"], ["Backpack", "Locker"], ["Recess", "Lunch break"],
      ["Math", "Science"], ["Field trip", "Assembly"], ["Graduation", "Prom"], ["Detention", "Principal's office"],
      ["Textbook", "Notebook"], ["Calculator", "Ruler"], ["School bus", "Carpool"], ["Group project", "Presentation"],
      ["Substitute teacher", "Student teacher"], ["Yearbook", "Class photo"], ["Spelling bee", "Science fair"], ["Gym class", "Art class"],
    ],
  },
  {
    id: "travel", name: "Travel & vehicles",
    pairs: [
      ["Plane", "Helicopter"], ["Car", "Taxi"], ["Bike", "Scooter"], ["Train", "Subway"], ["Boat", "Cruise ship"],
      ["Passport", "Boarding pass"], ["Suitcase", "Backpack"], ["Road trip", "Vacation"], ["Hot air balloon", "Parachute"],
      ["Motorcycle", "Moped"], ["Rocket", "Spaceship"], ["Tractor", "Bulldozer"], ["Ambulance", "Fire truck"],
      ["Jet lag", "Sunburn"], ["Souvenir", "Postcard"], ["Bus", "Tram"],
    ],
  },
  {
    id: "online", name: "Online",
    pairs: [
      ["Selfie", "Group photo"], ["Meme", "GIF"], ["Group chat", "Voice note"], ["Podcast", "Livestream"],
      ["Hashtag", "Emoji"], ["Wi-Fi", "Bluetooth"], ["Password", "Username"], ["Unboxing video", "Review video"],
      ["Dance trend", "Lip sync"], ["Spam", "Pop-up ad"], ["Screenshot", "Screen recording"], ["Dark mode", "Airplane mode"],
      ["Viral video", "Blooper reel"], ["Online shopping", "Food delivery"], ["Video call", "Phone call"], ["Battery low", "No signal"],
    ],
  },
  {
    id: "party", name: "Parties & holidays",
    pairs: [
      ["Birthday", "Anniversary"], ["Halloween", "Costume party"], ["Christmas", "New Year's Eve"], ["Fireworks", "Confetti"],
      ["Karaoke", "Talent show"], ["Piñata", "Party hat"], ["Sleepover", "Pajama party"], ["Barbecue", "Picnic"],
      ["Surprise party", "Baby shower"], ["Valentine's Day", "First date"], ["Easter egg hunt", "Treasure hunt"], ["Wedding cake", "Birthday cake"],
      ["Disco ball", "Strobe light"], ["Haunted house", "Escape room"], ["Concert", "Festival"], ["Thanksgiving", "Family reunion"],
    ],
  },
  {
    id: "fantasy", name: "Fantasy & sci-fi",
    pairs: [
      ["Dragon", "Dinosaur"], ["Wizard", "Witch"], ["Vampire", "Werewolf"], ["Ghost", "Zombie"], ["Unicorn", "Pegasus"],
      ["Mermaid", "Pirate"], ["Alien", "Robot"], ["Time machine", "Teleporter"], ["Superhero", "Villain"], ["Castle", "Tower"],
      ["Magic wand", "Crystal ball"], ["Fairy", "Elf"], ["Treasure map", "Secret door"], ["Invisibility", "Flying"],
      ["Spaceship", "UFO"], ["Ninja", "Samurai"], ["Mummy", "Skeleton"], ["Genie", "Fairy godmother"],
    ],
  },
  {
    id: "nature", name: "Nature & weather",
    pairs: [
      ["Rain", "Snow"], ["Thunderstorm", "Tornado"], ["Rainbow", "Sunset"], ["Mountain", "Hill"], ["Ocean", "Lake"],
      ["Forest", "Jungle"], ["Waterfall", "River"], ["Moon", "Sun"], ["Earthquake", "Tsunami"], ["Cave", "Tunnel"],
      ["Island", "Iceberg"], ["Fog", "Smoke"], ["Flower", "Tree"], ["Lightning", "Wildfire"], ["Star", "Planet"], ["Sand", "Mud"],
    ],
  },
  {
    id: "clothes", name: "Clothes & style",
    pairs: [
      ["Sneakers", "Boots"], ["Hoodie", "Sweater"], ["Jeans", "Sweatpants"], ["Sunglasses", "Glasses"], ["Hat", "Beanie"],
      ["Dress", "Skirt"], ["Pajamas", "Onesie"], ["Tie", "Bow tie"], ["Backpack", "Purse"], ["Flip-flops", "Sandals"],
      ["Earrings", "Necklace"], ["Gloves", "Mittens"], ["Swimsuit", "Shorts"], ["Tuxedo", "Suit"], ["Tattoo", "Piercing"], ["Scarf", "Bandana"],
    ],
  },
  {
    id: "brands", name: "Brands",
    pairs: [
      ["Nike", "Adidas"], ["Apple", "Samsung"], ["Coca-Cola", "Pepsi"], ["McDonald's", "Burger King"], ["Starbucks", "Dunkin'"],
      ["IKEA", "Target"], ["Amazon", "eBay"], ["Lego", "Barbie"], ["Gucci", "Louis Vuitton"], ["Red Bull", "Monster"],
      ["Crocs", "Birkenstocks"], ["Stanley cup", "Hydro Flask"], ["Zara", "H&M"], ["Shein", "Temu"], ["Lululemon", "Alo"],
      ["Chipotle", "Taco Bell"], ["Supreme", "Off-White"], ["Tesla", "BMW"], ["Ray-Ban", "Oakley"], ["Rolex", "Apple Watch"],
      ["Sephora", "Ulta"], ["Trader Joe's", "Whole Foods"], ["Costco", "Walmart"], ["Glossier", "Rare Beauty"], ["Owala", "Yeti"],
    ],
  },
  {
    id: "tech", name: "Apps & tech",
    pairs: [
      ["TikTok", "Instagram Reels"], ["Snapchat", "BeReal"], ["Spotify", "Apple Music"], ["Netflix", "Disney+"], ["YouTube", "Twitch"],
      ["ChatGPT", "Siri"], ["Uber", "Lyft"], ["Airbnb", "Hotel app"], ["WhatsApp", "iMessage"], ["Discord", "Slack"],
      ["Google Maps", "Waze"], ["Venmo", "Cash App"], ["AirPods", "Headphones"], ["iPhone", "Android"], ["PlayStation", "Xbox"],
      ["Nintendo Switch", "Steam Deck"], ["Tinder", "Hinge"], ["Duolingo", "Wordle"], ["Pinterest", "Tumblr"], ["Reddit", "X (Twitter)"],
      ["DoorDash", "Uber Eats"], ["Zoom", "FaceTime"], ["Kindle", "iPad"], ["Roomba", "Alexa"], ["Vision Pro", "VR headset"],
    ],
  },
  {
    id: "celebs", name: "Famous people",
    pairs: [
      ["Taylor Swift", "Sabrina Carpenter"], ["Beyoncé", "Rihanna"], ["Drake", "Kendrick Lamar"], ["Bad Bunny", "J Balvin"],
      ["Billie Eilish", "Olivia Rodrigo"], ["Elon Musk", "Mark Zuckerberg"], ["Kim Kardashian", "Kylie Jenner"], ["MrBeast", "Kai Cenat"],
      ["Zendaya", "Timothée Chalamet"], ["The Rock", "John Cena"], ["Oprah", "Ellen"], ["Lionel Messi", "Cristiano Ronaldo"],
      ["LeBron James", "Stephen Curry"], ["Ariana Grande", "Selena Gomez"], ["Harry Styles", "Shawn Mendes"], ["Chappell Roan", "Charli XCX"],
      ["Pedro Pascal", "Ryan Reynolds"], ["Serena Williams", "Simone Biles"], ["Gordon Ramsay", "Guy Fieri"], ["Travis Kelce", "Patrick Mahomes"],
      ["Ice Spice", "Doja Cat"], ["SZA", "Dua Lipa"], ["Jeff Bezos", "Bill Gates"], ["Snoop Dogg", "Martha Stewart"], ["The Weeknd", "Bruno Mars"],
    ],
  },
  {
    id: "screen", name: "TV, movies & shows",
    pairs: [
      ["Stranger Things", "Wednesday"], ["Squid Game", "The Hunger Games"], ["Barbie", "Oppenheimer"], ["Harry Potter", "Lord of the Rings"],
      ["The Office", "Parks and Rec"], ["Friends", "How I Met Your Mother"], ["Breaking Bad", "Better Call Saul"], ["Shrek", "Minions"],
      ["Spider-Man", "Batman"], ["Star Wars", "Star Trek"], ["Frozen", "Moana"], ["The Bear", "Succession"],
      ["Love Island", "The Bachelor"], ["SpongeBob", "The Simpsons"], ["Euphoria", "Gossip Girl"], ["Wicked", "Mamma Mia"],
      ["Bridgerton", "The Crown"], ["Game of Thrones", "House of the Dragon"], ["The Last of Us", "The Walking Dead"], ["Severance", "Black Mirror"],
      ["KPop Demon Hunters", "Encanto"], ["Inside Out", "Toy Story"], ["Dune", "Interstellar"], ["Avatar", "Jurassic Park"],
    ],
  },
  {
    id: "slang", name: "Internet slang",
    pairs: [
      ["Rizz", "Aura"], ["Delulu", "Main character"], ["Brainrot", "Doomscrolling"], ["Slay", "Ate"], ["Sigma", "Alpha"],
      ["NPC", "Side quest"], ["Ick", "Red flag"], ["Situationship", "Talking stage"], ["Gaslighting", "Ghosting"], ["No cap", "Fr fr"],
      ["Mid", "Basic"], ["Cringe", "Awkward"], ["Glow up", "Era"], ["Lowkey", "Highkey"], ["Mewing", "Looksmaxxing"],
      ["Skibidi", "Gyatt"], ["Bussin", "Fire"], ["Touch grass", "Chronically online"], ["Girl dinner", "Hot girl walk"], ["6-7", "Tung tung sahur"],
      ["Rent free", "Living in my head"], ["Caught in 4K", "Receipts"], ["Brat summer", "Demure"], ["Ratio", "L"],
    ],
  },
  {
    id: "trends", name: "Trends & lifestyle",
    pairs: [
      ["Pickleball", "Padel"], ["Labubu", "Squishmallow"], ["Dubai chocolate", "Crumbl cookie"], ["Matcha latte", "Protein shake"],
      ["Cold plunge", "Sauna"], ["Run club", "Hot yoga"], ["Skincare routine", "Mouth taping"], ["Mushroom coffee", "Celery juice"],
      ["Ozempic", "Creatine"], ["Air fryer", "Instant Pot"], ["Thrifting", "Depop"], ["Vinyl records", "Film camera"],
      ["Tiny house", "Van life"], ["Cottagecore", "Clean girl aesthetic"], ["Silent disco", "Rave"], ["Sourdough starter", "Kombucha"],
      ["Escape room", "Axe throwing"], ["Charcuterie board", "Butter board"], ["Eras Tour", "Coachella"], ["Hot honey", "Sriracha"],
      ["Gua sha", "Jade roller"], ["Smash burger", "Birria tacos"], ["Pilates princess", "Gym bro"], ["Pop Mart", "Blind box"],
    ],
  },
  {
    id: "gaming", name: "Gaming",
    pairs: [
      ["Minecraft", "Roblox"], ["Fortnite", "Call of Duty"], ["Mario", "Sonic"], ["Pokémon", "Digimon"], ["Among Us", "Fall Guys"],
      ["Zelda", "Elden Ring"], ["GTA", "Red Dead Redemption"], ["League of Legends", "Valorant"], ["FIFA", "Madden"], ["Tetris", "Candy Crush"],
      ["Animal Crossing", "Stardew Valley"], ["The Sims", "SimCity"], ["Pac-Man", "Space Invaders"], ["Mario Kart", "Rocket League"], ["Pikachu", "Kirby"],
      ["Speedrun", "Let's Play"], ["Loot box", "Battle pass"], ["Boss fight", "Final level"], ["Grow a Garden", "Steal a Brainrot"], ["Geometry Dash", "Subway Surfers"],
    ],
  },
  {
    id: "snacks", name: "Snacks & fast food",
    pairs: [
      ["Takis", "Hot Cheetos"], ["Oreos", "Chips Ahoy"], ["Doritos", "Pringles"], ["KitKat", "Twix"], ["Skittles", "M&M's"],
      ["Chick-fil-A", "Popeyes"], ["Wendy's", "Five Guys"], ["In-N-Out", "Shake Shack"], ["Subway", "Jersey Mike's"], ["Domino's", "Pizza Hut"],
      ["Krispy Kreme", "Dunkin' Donuts"], ["Prime", "Gatorade"], ["Celsius", "Red Bull"], ["Nutella", "Peanut butter"], ["Pop-Tarts", "Toaster Strudel"],
      ["Reese's", "Snickers"], ["Haribo", "Sour Patch Kids"], ["Ben & Jerry's", "Häagen-Dazs"], ["Lunchables", "Uncrustables"], ["Olipop", "Poppi"],
      ["Kinder Bueno", "Ferrero Rocher"], ["Shin Ramyun", "Maruchan"], ["Pocky", "Hello Panda"], ["Mochi", "Boba"],
    ],
  },
  {
    id: "sportsstars", name: "Sports teams & leagues",
    pairs: [
      ["Real Madrid", "Barcelona"], ["Lakers", "Celtics"], ["Yankees", "Red Sox"], ["NFL", "NBA"], ["Super Bowl", "World Cup"],
      ["Olympics", "X Games"], ["Formula 1", "NASCAR"], ["Wimbledon", "US Open"], ["UFC", "WWE"], ["Premier League", "Champions League"],
      ["Manchester United", "Liverpool"], ["Chiefs", "Eagles"], ["March Madness", "NBA Finals"], ["Tour de France", "Marathon"], ["Harlem Globetrotters", "Dream Team"],
      ["Inter Miami", "LA Galaxy"], ["Max Verstappen", "Lewis Hamilton"], ["Caitlin Clark", "Angel Reese"], ["Shohei Ohtani", "Aaron Judge"], ["Victor Wembanyama", "Luka Dončić"],
    ],
  },
  {
    id: "cars", name: "Cars & rides",
    pairs: [
      ["Tesla", "Rivian"], ["Ferrari", "Lamborghini"], ["Jeep", "Land Rover"], ["Toyota Prius", "Honda Civic"], ["Cybertruck", "Hummer"],
      ["Porsche", "Corvette"], ["Mini Cooper", "VW Beetle"], ["Rolls-Royce", "Bentley"], ["Waymo", "Uber"], ["E-bike", "Electric scooter"],
      ["Ford F-150", "Ram truck"], ["Bugatti", "McLaren"], ["Vespa", "Harley-Davidson"], ["Limo", "Party bus"], ["Golf cart", "Go-kart"],
    ],
  },
  {
    id: "cartoons", name: "Characters",
    pairs: [
      ["Mickey Mouse", "Bugs Bunny"], ["Hello Kitty", "Pochacco"], ["Shrek", "Grinch"], ["Elsa", "Rapunzel"], ["Spider-Man", "Iron Man"],
      ["Yoda", "Baby Groot"], ["Peppa Pig", "Bluey"], ["Garfield", "Scooby-Doo"], ["Patrick Star", "Squidward"], ["Homer Simpson", "Peter Griffin"],
      ["Barbie", "Ken"], ["Darth Vader", "Thanos"], ["Stitch", "Pikachu"], ["Wednesday Addams", "Coraline"], ["Joker", "Harley Quinn"],
      ["Winnie the Pooh", "Paddington"], ["Sonic", "Knuckles"], ["Kermit", "Elmo"], ["Gru", "Minion"], ["Wonder Woman", "Captain Marvel"],
    ],
  },
];

export const byId = (id) => CATEGORIES.find((c) => c.id === id) || null;
