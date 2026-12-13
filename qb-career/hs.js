/* QB Career: real high schools to start from.

   Schools are real places. The football ratings and everything that happens to a player there
   are made up. Each state lists its districts (or regions) with five schools each. The last
   number is a rough football reputation, 1 to 5. Pure data plus a few helpers, so it runs in Node too. */
(function (root) {
  "use strict";

  var STATES = {
    AL: { name: "Alabama", regions: {
      "North Alabama": [["Bob Jones High School","Madison",4],["Hartselle High School","Hartselle",4],["Florence High School","Florence",3],["Huntsville High School","Huntsville",3],["Grissom High School","Huntsville",2]],
      "Birmingham Metro": [["Hoover High School","Hoover",5],["Thompson High School","Alabaster",5],["Vestavia Hills High School","Vestavia Hills",3],["Mountain Brook High School","Mountain Brook",3],["Parker High School","Birmingham",2]],
      "West Alabama": [["Hillcrest High School","Tuscaloosa",3],["Northridge High School","Tuscaloosa",3],["Tuscaloosa County High School","Northport",2],["Paul W. Bryant High School","Tuscaloosa",2],["Demopolis High School","Demopolis",2]],
      "East Central Alabama": [["Central High School","Phenix City",4],["Auburn High School","Auburn",4],["Opelika High School","Opelika",3],["Prattville High School","Prattville",3],["Benjamin Russell High School","Alexander City",2]],
      "South Alabama and Gulf Coast": [["Saraland High School","Saraland",4],["Daphne High School","Daphne",3],["Theodore High School","Theodore",2],["Spanish Fort High School","Spanish Fort",3],["Mary G. Montgomery High School","Semmes",1]]
    } },
    AK: { name: "Alaska", regions: {
      "Anchorage Bowl": [["Service High School","Anchorage",4],["Dimond High School","Anchorage",3],["West Anchorage High School","Anchorage",2],["East Anchorage High School","Anchorage",2],["Bartlett High School","Anchorage",1]],
      "Mat-Su and Eagle River": [["Colony High School","Palmer",4],["Palmer High School","Palmer",3],["Wasilla High School","Wasilla",3],["Chugiak High School","Chugiak",2],["Eagle River High School","Eagle River",2]],
      "Fairbanks Area": [["Lathrop High School","Fairbanks",2],["West Valley High School","Fairbanks",3],["North Pole High School","North Pole",2],["Ben Eielson Jr/Sr High School","Eielson AFB",1],["Monroe Catholic High School","Fairbanks",1]],
      "Southeast and Coastal": [["Juneau-Douglas High School","Juneau",2],["Thunder Mountain High School","Juneau",2],["Ketchikan High School","Ketchikan",2],["Soldotna High School","Soldotna",2],["Kodiak High School","Kodiak",1]]
    } },
    AZ: { name: "Arizona", regions: {
      "East Valley": [["Chandler High School","Chandler",3],["Hamilton High School","Chandler",5],["Desert Ridge High School","Mesa",3],["Red Mountain High School","Mesa",3],["Gilbert High School","Gilbert",2]],
      "West Valley": [["Centennial High School","Peoria",3],["Liberty High School","Peoria",3],["Sunrise Mountain High School","Peoria",2],["Verrado High School","Buckeye",2],["Millennium High School","Goodyear",2]],
      "Phoenix and Scottsdale": [["Saguaro High School","Scottsdale",4],["Chaparral High School","Scottsdale",3],["Brophy College Preparatory","Phoenix",4],["Pinnacle High School","Phoenix",3],["Mountain Pointe High School","Phoenix",3]],
      "Tucson Area": [["Salpointe Catholic High School","Tucson",3],["Sahuaro High School","Tucson",3],["Marana High School","Marana",2],["Tucson High Magnet School","Tucson",2],["Canyon del Oro High School","Oro Valley",2]],
      "Northern and Rural Arizona": [["Flagstaff High School","Flagstaff",2],["Prescott High School","Prescott",2],["Lake Havasu High School","Lake Havasu City",2],["Yuma High School","Yuma",2],["Kingman High School","Kingman",1]]
    } },
    AR: { name: "Arkansas", regions: {
      "Central Arkansas": [["Bryant High School","Bryant",4],["Conway High School","Conway",4],["Little Rock Central High School","Little Rock",3],["Cabot High School","Cabot",3],["Benton High School","Benton",3]],
      "Northwest Arkansas": [["Bentonville High School","Bentonville",4],["Fayetteville High School","Fayetteville",3],["Springdale High School","Springdale",3],["Rogers High School","Rogers",3],["Har-Ber High School","Springdale",2]],
      "River Valley and West": [["Fort Smith Northside High School","Fort Smith",3],["Van Buren High School","Van Buren",3],["Greenwood High School","Greenwood",3],["Russellville High School","Russellville",3],["Alma High School","Alma",1]],
      "Northeast Arkansas": [["Jonesboro High School","Jonesboro",3],["Valley View High School","Jonesboro",3],["Greene County Tech High School","Paragould",3],["Blytheville High School","Blytheville",2],["Batesville High School","Batesville",2]],
      "Southwest Arkansas": [["Arkadelphia High School","Arkadelphia",2],["Hot Springs High School","Hot Springs",2],["Arkansas High School","Texarkana",2],["Magnolia High School","Magnolia",3],["El Dorado High School","El Dorado",3]],
      "South and Delta Arkansas": [["Pine Bluff High School","Pine Bluff",2],["Dumas High School","Dumas",2],["McGehee High School","McGehee",1],["Crossett High School","Crossett",2],["Warren High School","Warren",2]]
    } },
    CA: { name: "California", regions: {
      "CIF Southern Section - Orange County": [["Mater Dei High School","Santa Ana",5],["Servite High School","Anaheim",4],["Orange Lutheran High School","Orange",4],["Santa Margarita Catholic High School","Rancho Santa Margarita",4],["Edison High School","Huntington Beach",2]],
      "CIF Southern Section - Los Angeles County": [["St. John Bosco High School","Bellflower",5],["Long Beach Poly High School","Long Beach",4],["Serra High School","Gardena",3],["Bishop Amat Memorial High School","La Puente",3],["Lakewood High School","Lakewood",2]],
      "CIF Southern Section - Inland": [["Centennial High School","Corona",4],["Norco High School","Norco",3],["Rancho Cucamonga High School","Rancho Cucamonga",3],["Redlands High School","Redlands",3],["Yucaipa High School","Yucaipa",1]],
      "CIF Los Angeles City Section": [["Narbonne High School","Harbor City",3],["Venice High School","Los Angeles",2],["Birmingham High School","Lake Balboa",2],["Crenshaw High School","Los Angeles",3],["Banning High School","Wilmington",2]],
      "CIF San Diego Section": [["Helix High School","La Mesa",3],["Cathedral Catholic High School","San Diego",3],["Oceanside High School","Oceanside",2],["Torrey Pines High School","San Diego",2],["Mission Hills High School","San Marcos",1]],
      "CIF Central Section": [["Clovis High School","Clovis",3],["Buchanan High School","Clovis",4],["Clovis West High School","Fresno",3],["Bakersfield High School","Bakersfield",3],["Liberty High School","Bakersfield",2]],
      "CIF Sac-Joaquin Section": [["Folsom High School","Folsom",4],["Oak Ridge High School","El Dorado Hills",3],["Grant Union High School","Sacramento",3],["Pleasant Grove High School","Elk Grove",3],["Central Catholic High School","Modesto",3]],
      "CIF North Coast Section": [["De La Salle High School","Concord",5],["Monte Vista High School","Danville",3],["Liberty High School","Brentwood",3],["Amador Valley High School","Pleasanton",2],["Campolindo High School","Moraga",2]],
      "CIF Central Coast Section": [["Serra High School","San Mateo",3],["Bellarmine College Preparatory","San Jose",3],["St. Francis High School","Mountain View",3],["Valley Christian High School","San Jose",3],["Los Gatos High School","Los Gatos",2]],
      "CIF Northern Section": [["Enterprise High School","Redding",2],["Pleasant Valley High School","Chico",2],["Chico High School","Chico",2],["Red Bluff High School","Red Bluff",1],["Shasta High School","Redding",2]]
    } },
    CO: { name: "Colorado", regions: {
      "Denver Metro": [["Cherry Creek High School","Greenwood Village",4],["Valor Christian High School","Highlands Ranch",5],["Mullen High School","Denver",3],["Regis Jesuit High School","Aurora",3],["Columbine High School","Littleton",3]],
      "Northern Front Range": [["Fort Collins High School","Fort Collins",3],["Rocky Mountain High School","Fort Collins",3],["Loveland High School","Loveland",2],["Windsor High School","Windsor",3],["Fossil Ridge High School","Fort Collins",2]],
      "Colorado Springs Area": [["Pine Creek High School","Colorado Springs",3],["Cheyenne Mountain High School","Colorado Springs",3],["Palmer High School","Colorado Springs",2],["Doherty High School","Colorado Springs",2],["Air Academy High School","USAF Academy",2]],
      "Western Slope": [["Grand Junction High School","Grand Junction",2],["Fruita Monument High School","Fruita",3],["Durango High School","Durango",2],["Montrose High School","Montrose",2],["Palisade High School","Palisade",2]],
      "Pueblo and Southern Colorado": [["Pueblo Central High School","Pueblo",2],["Pueblo South High School","Pueblo",2],["Pueblo West High School","Pueblo West",2],["Pueblo East High School","Pueblo",3],["Canon City High School","Canon City",2]]
    } },
    CT: { name: "Connecticut", regions: {
      "Fairfield County": [["Greenwich High School","Greenwich",3],["Darien High School","Darien",3],["Staples High School","Westport",3],["St. Joseph High School","Trumbull",3],["Warde High School","Fairfield",2]],
      "New Haven Area": [["Hillhouse High School","New Haven",2],["Hamden High School","Hamden",2],["Cheshire High School","Cheshire",3],["Guilford High School","Guilford",2],["Notre Dame Catholic High School","West Haven",2]],
      "Hartford Area": [["Southington High School","Southington",4],["Glastonbury High School","Glastonbury",3],["Windsor High School","Windsor",3],["Manchester High School","Manchester",2],["Conard High School","West Hartford",2]],
      "Eastern Connecticut": [["Norwich Free Academy","Norwich",3],["New London High School","New London",2],["Ledyard High School","Ledyard",2],["Stonington High School","Pawcatuck",1],["Windham High School","Willimantic",1]],
      "Northwest and Central Connecticut": [["Torrington High School","Torrington",2],["Newtown High School","Newtown",3],["Berlin High School","Berlin",3],["Naugatuck High School","Naugatuck",3],["Woodland Regional High School","Beacon Falls",2]]
    } },
    DE: { name: "Delaware", regions: {
      "New Castle County North": [["Concord High School","Wilmington",3],["Brandywine High School","Wilmington",2],["Mount Pleasant High School","Wilmington",2],["Salesianum School","Wilmington",4],["Archmere Academy","Claymont",3]],
      "New Castle County South": [["Newark High School","Newark",2],["Glasgow High School","Newark",2],["William Penn High School","New Castle",3],["Christiana High School","Newark",2],["Middletown High School","Middletown",3]],
      "Kent County": [["Dover High School","Dover",3],["Caesar Rodney High School","Camden",3],["Smyrna High School","Smyrna",3],["Polytech High School","Woodside",2],["Milford High School","Milford",1]],
      "Sussex County": [["Sussex Central High School","Georgetown",3],["Cape Henlopen High School","Lewes",2],["Indian River High School","Dagsboro",3],["Seaford High School","Seaford",2],["Laurel High School","Laurel",1]]
    } },
    FL: { name: "Florida", regions: {
      "Miami-Dade": [["Miami Central High School","Miami",5],["Miami Northwestern High School","Miami",5],["Booker T. Washington High School","Miami",3],["Columbus High School","Miami",4],["Palmetto High School","Miami",3]],
      "Broward County": [["St. Thomas Aquinas High School","Fort Lauderdale",5],["American Heritage School","Plantation",4],["Chaminade-Madonna College Preparatory","Hollywood",3],["Cardinal Gibbons High School","Fort Lauderdale",3],["Dillard High School","Fort Lauderdale",2]],
      "Palm Beach and Treasure Coast": [["Glades Central High School","Belle Glade",4],["Dwyer High School","Palm Beach Gardens",3],["Palm Beach Central High School","Wellington",3],["Jupiter High School","Jupiter",2],["Martin County High School","Stuart",2]],
      "Tampa and Hillsborough": [["Plant High School","Tampa",4],["Armwood High School","Seffner",4],["Jesuit High School","Tampa",3],["Wharton High School","Tampa",2],["Gaither High School","Tampa",2]],
      "Pinellas and Pasco": [["Lakewood High School","St. Petersburg",2],["Tarpon Springs High School","Tarpon Springs",3],["Largo High School","Largo",2],["East Lake High School","Tarpon Springs",3],["Wesley Chapel High School","Wesley Chapel",2]],
      "Orlando and Central Florida": [["Dr. Phillips High School","Orlando",4],["Apopka High School","Apopka",3],["Oak Ridge High School","Orlando",3],["Lake Mary High School","Lake Mary",3],["Edgewater High School","Orlando",2]],
      "Space Coast and Volusia": [["Merritt Island High School","Merritt Island",2],["Viera High School","Viera",3],["Cocoa High School","Cocoa",3],["Mainland High School","Daytona Beach",2],["Rockledge High School","Rockledge",2]],
      "Southwest Florida": [["Naples High School","Naples",3],["Fort Myers High School","Fort Myers",3],["Immokalee High School","Immokalee",3],["Bishop Verot Catholic High School","Fort Myers",2],["Island Coast High School","Cape Coral",1]],
      "Jacksonville and Northeast Florida": [["Mandarin High School","Jacksonville",3],["Trinity Christian Academy","Jacksonville",3],["Bartram Trail High School","St. Johns",3],["Nease High School","Ponte Vedra",3],["Sandalwood High School","Jacksonville",2]],
      "Florida Panhandle": [["Pace High School","Pace",3],["Niceville High School","Niceville",3],["Pensacola High School","Pensacola",2],["Choctawhatchee High School","Fort Walton Beach",2],["Rutherford High School","Panama City",1]]
    } },
    GA: { name: "Georgia", regions: {
      "North Metro Atlanta": [["Milton High School","Alpharetta",4],["Roswell High School","Roswell",3],["Lambert High School","Suwanee",3],["Alpharetta High School","Alpharetta",2],["Collins Hill High School","Suwanee",4]],
      "Gwinnett and East Metro": [["Archer High School","Lawrenceville",4],["Grayson High School","Loganville",4],["Brookwood High School","Snellville",3],["Parkview High School","Lilburn",3],["Mill Creek High School","Hoschton",4]],
      "Cobb and Northwest Metro": [["Walton High School","Marietta",3],["Pope High School","Marietta",2],["Harrison High School","Kennesaw",3],["Kennesaw Mountain High School","Kennesaw",3],["McEachern High School","Powder Springs",4]],
      "South Metro Atlanta": [["Westlake High School","Atlanta",3],["Mays High School","Atlanta",2],["Tri-Cities High School","East Point",2],["Langston Hughes High School","Fairburn",3],["Starr's Mill High School","Fayetteville",3]],
      "Northwest Georgia": [["Rome High School","Rome",3],["Cartersville High School","Cartersville",4],["Calhoun High School","Calhoun",3],["Dalton High School","Dalton",3],["Allatoona High School","Acworth",2]],
      "Northeast Georgia": [["Buford High School","Buford",4],["Gainesville High School","Gainesville",3],["Jefferson High School","Jefferson",3],["Commerce High School","Commerce",2],["Habersham Central High School","Mt. Airy",2]],
      "Central Georgia": [["Warner Robins High School","Warner Robins",3],["Peach County High School","Fort Valley",4],["Houston County High School","Warner Robins",2],["Northside High School","Warner Robins",3],["Perry High School","Perry",2]],
      "West Georgia": [["Carrollton High School","Carrollton",4],["Newnan High School","Newnan",3],["Callaway High School","Hogansville",2],["Columbus High School","Columbus",2],["Carver High School","Columbus",2]],
      "South Georgia": [["Valdosta High School","Valdosta",4],["Lowndes High School","Valdosta",3],["Colquitt County High School","Moultrie",4],["Camden County High School","Kingsland",3],["Thomas County Central High School","Thomasville",3]],
      "Savannah and Augusta": [["Benedictine Military School","Savannah",3],["Greenbrier High School","Evans",2],["Lakeside High School","Evans",3],["Statesboro High School","Statesboro",2],["Effingham County High School","Springfield",3]]
    } },
    HI: { name: "Hawaii", regions: {
      "Interscholastic League of Honolulu": [["Saint Louis School","Honolulu",5],["Punahou School","Honolulu",3],["Kamehameha Schools Kapalama","Honolulu",4],["Iolani School","Honolulu",3],["Damien Memorial School","Honolulu",2]],
      "Oahu Interscholastic Association": [["Mililani High School","Mililani",4],["Waianae High School","Waianae",3],["Farrington High School","Honolulu",2],["Kahuku High School","Kahuku",4],["Campbell High School","Ewa Beach",3]],
      "Hawaii Island": [["Hilo High School","Hilo",2],["Konawaena High School","Kealakekua",3],["Kamehameha Schools Hawaii","Keaau",3],["Kealakehe High School","Kailua-Kona",2],["Waiakea High School","Hilo",2]],
      "Maui and Kauai": [["Baldwin High School","Wailuku",3],["Lahainaluna High School","Lahaina",3],["Maui High School","Kahului",2],["Kauai High School","Lihue",2],["Waimea High School","Waimea",1]]
    } },
    ID: { name: "Idaho", regions: {
      "North Idaho": [["Coeur d'Alene High School","Coeur d'Alene",3],["Post Falls High School","Post Falls",3],["Lake City High School","Coeur d'Alene",2],["Lewiston High School","Lewiston",2],["Sandpoint High School","Sandpoint",2]],
      "Treasure Valley": [["Rocky Mountain High School","Meridian",4],["Eagle High School","Eagle",3],["Borah High School","Boise",3],["Nampa High School","Nampa",2],["Caldwell High School","Caldwell",2]],
      "Magic Valley": [["Twin Falls High School","Twin Falls",2],["Canyon Ridge High School","Twin Falls",3],["Burley High School","Burley",2],["Jerome High School","Jerome",2],["Wood River High School","Hailey",2]],
      "Eastern Idaho": [["Skyline High School","Idaho Falls",3],["Highland High School","Pocatello",2],["Madison High School","Rexburg",3],["Rigby High School","Rigby",3],["Idaho Falls High School","Idaho Falls",2]]
    } },
    IL: { name: "Illinois", regions: {
      "Chicago Public League": [["Simeon Career Academy","Chicago",4],["Lane Tech College Prep","Chicago",2],["Morgan Park High School","Chicago",3],["Kenwood Academy","Chicago",2],["Marshall Metropolitan High School","Chicago",1]],
      "Chicago Catholic League": [["Mount Carmel High School","Chicago",5],["St. Rita of Cascia High School","Chicago",4],["Brother Rice High School","Chicago",3],["Marist High School","Chicago",3],["Fenwick High School","Oak Park",3]],
      "North Suburbs": [["New Trier High School","Winnetka",3],["Maine South High School","Park Ridge",3],["Loyola Academy","Wilmette",4],["Libertyville High School","Libertyville",3],["Warren Township High School","Gurnee",2]],
      "West Suburbs": [["Wheaton Warrenville South High School","Wheaton",4],["Glenbard West High School","Glen Ellyn",3],["Hinsdale Central High School","Hinsdale",3],["York High School","Elmhurst",3],["Naperville Central High School","Naperville",3]],
      "South Suburbs and Will County": [["Lincoln-Way East High School","Frankfort",4],["Joliet Catholic Academy","Joliet",4],["Bolingbrook High School","Bolingbrook",3],["Homewood-Flossmoor High School","Flossmoor",4],["Minooka Community High School","Minooka",3]],
      "Northwest and Fox Valley": [["Cary-Grove High School","Cary",4],["Prairie Ridge High School","Crystal Lake",3],["Huntley High School","Huntley",3],["Barrington High School","Barrington",2],["Batavia High School","Batavia",2]],
      "Central Illinois": [["Rochester High School","Rochester",3],["Sacred Heart-Griffin High School","Springfield",4],["Normal Community High School","Normal",2],["Mahomet-Seymour High School","Mahomet",3],["Bloomington High School","Bloomington",2]],
      "Southern and Western Illinois": [["Edwardsville High School","Edwardsville",4],["Belleville West High School","Belleville",2],["Mt. Vernon Township High School","Mount Vernon",3],["Carbondale Community High School","Carbondale",2],["Quincy High School","Quincy",3]]
    } },
    IN: { name: "Indiana", regions: {
      "Indianapolis Metro": [["Cathedral High School","Indianapolis",4],["Warren Central High School","Indianapolis",3],["Lawrence North High School","Indianapolis",3],["Ben Davis High School","Indianapolis",3],["Center Grove High School","Greenwood",4]],
      "Northwest Indiana": [["Merrillville High School","Merrillville",3],["Valparaiso High School","Valparaiso",3],["Crown Point High School","Crown Point",3],["Chesterton High School","Chesterton",3],["Hobart High School","Hobart",2]],
      "Northeast Indiana": [["Carroll High School","Fort Wayne",3],["Bishop Dwenger High School","Fort Wayne",4],["Snider High School","Fort Wayne",2],["Homestead High School","Fort Wayne",3],["Penn High School","Mishawaka",4]],
      "Hamilton and Hendricks Counties": [["Westfield High School","Westfield",3],["Carmel High School","Carmel",3],["Zionsville Community High School","Zionsville",3],["Brownsburg High School","Brownsburg",4],["Noblesville High School","Noblesville",3]],
      "Southern Indiana": [["Jasper High School","Jasper",4],["Evansville Mater Dei High School","Evansville",3],["Columbus East High School","Columbus",3],["Floyd Central High School","Floyds Knobs",3],["Evansville Reitz High School","Evansville",2]],
      "East and West Central Indiana": [["Muncie Central High School","Muncie",3],["Harrison High School","West Lafayette",3],["Lafayette Jefferson High School","Lafayette",2],["Kokomo High School","Kokomo",2],["Anderson High School","Anderson",2]]
    } },
    IA: { name: "Iowa", regions: {
      "Eastern Iowa": [["Cedar Falls High School","Cedar Falls",3],["Cedar Rapids Washington High School","Cedar Rapids",2],["Dubuque Senior High School","Dubuque",2],["Linn-Mar High School","Marion",3],["Iowa City West High School","Iowa City",3]],
      "Des Moines Metro": [["Valley High School","West Des Moines",4],["Dowling Catholic High School","West Des Moines",5],["Southeast Polk High School","Pleasant Hill",4],["Ankeny High School","Ankeny",3],["Johnston High School","Johnston",3]],
      "Western Iowa": [["Sioux City East High School","Sioux City",2],["Bishop Heelan Catholic High School","Sioux City",3],["Lewis Central High School","Council Bluffs",3],["Sergeant Bluff-Luton High School","Sergeant Bluff",3],["Le Mars Community High School","Le Mars",2]],
      "North Central Iowa": [["Waverly-Shell Rock High School","Waverly",4],["Mason City High School","Mason City",2],["Waterloo West High School","Waterloo",2],["Fort Dodge High School","Fort Dodge",2],["Decorah High School","Decorah",1]],
      "Small-Town Iowa": [["West Lyon High School","Inwood",4],["Dike-New Hartford High School","Dike",4],["Western Dubuque High School","Epworth",3],["Van Meter High School","Van Meter",3],["Algona High School","Algona",1]]
    } },
    KS: { name: "Kansas", regions: {
      "Wichita Area": [["Maize High School","Maize",4],["Derby High School","Derby",3],["Bishop Carroll Catholic High School","Wichita",3],["Wichita East High School","Wichita",2],["Andover High School","Andover",3]],
      "Kansas City Area": [["Blue Valley North High School","Overland Park",3],["Olathe North High School","Olathe",3],["Shawnee Mission East High School","Prairie Village",3],["Bishop Miege High School","Roeland Park",4],["Olathe South High School","Olathe",2]],
      "Northeast Kansas": [["Washburn Rural High School","Topeka",3],["Topeka High School","Topeka",2],["Manhattan High School","Manhattan",3],["Lawrence High School","Lawrence",2],["Junction City High School","Junction City",2]],
      "Central and Western Kansas": [["Dodge City High School","Dodge City",2],["Garden City High School","Garden City",2],["Hays High School","Hays",3],["Salina Central High School","Salina",3],["Great Bend High School","Great Bend",2]],
      "Southeast Kansas": [["Pittsburg High School","Pittsburg",3],["Independence High School","Independence",2],["Parsons High School","Parsons",1],["Chanute High School","Chanute",2],["Fort Scott High School","Fort Scott",1]]
    } },
    KY: { name: "Kentucky", regions: {
      "Louisville": [["St. Xavier High School","Louisville",4],["Trinity High School","Louisville",5],["Male High School","Louisville",3],["Ballard High School","Louisville",3],["duPont Manual High School","Louisville",1]],
      "Northern Kentucky": [["Highlands High School","Fort Thomas",5],["Covington Catholic High School","Park Hills",4],["Beechwood High School","Fort Mitchell",3],["Boone County High School","Florence",2],["Dixie Heights High School","Edgewood",3]],
      "Central Kentucky": [["Lexington Catholic High School","Lexington",3],["Boyle County High School","Danville",3],["Bryan Station High School","Lexington",2],["Franklin County High School","Frankfort",2],["Madison Central High School","Richmond",3]],
      "Western Kentucky": [["Owensboro High School","Owensboro",3],["Daviess County High School","Owensboro",2],["Bowling Green High School","Bowling Green",3],["Greenwood High School","Bowling Green",3],["Paducah Tilghman High School","Paducah",2]],
      "Eastern Kentucky": [["Pikeville High School","Pikeville",4],["Belfry High School","Belfry",3],["Johnson Central High School","Paintsville",3],["Corbin High School","Corbin",4],["Russell High School","Russell",3]]
    } },
    LA: { name: "Louisiana", regions: {
      "New Orleans": [["Jesuit High School","New Orleans",4],["Brother Martin High School","New Orleans",3],["Holy Cross School","New Orleans",3],["Edna Karr High School","New Orleans",4],["St. Augustine High School","New Orleans",3]],
      "Northshore": [["Mandeville High School","Mandeville",3],["Slidell High School","Slidell",3],["Fontainebleau High School","Mandeville",2],["Hammond High School","Hammond",2],["Covington High School","Covington",3]],
      "River Parishes and Jefferson": [["John Curtis Christian School","River Ridge",5],["Destrehan High School","Destrehan",4],["St. Charles Catholic High School","LaPlace",3],["Hahnville High School","Boutte",4],["West Jefferson High School","Harvey",2]],
      "Baton Rouge": [["Catholic High School","Baton Rouge",4],["Zachary High School","Zachary",4],["Dutchtown High School","Geismar",3],["Central High School","Central",3],["Woodlawn High School","Baton Rouge",2]],
      "Acadiana": [["Teurlings Catholic High School","Lafayette",3],["Acadiana High School","Lafayette",3],["Notre Dame High School","Crowley",3],["St. Thomas More High School","Lafayette",4],["Westgate High School","New Iberia",2]],
      "Southwest Louisiana": [["Barbe High School","Lake Charles",3],["Sulphur High School","Sulphur",3],["Westlake High School","Westlake",2],["Leesville High School","Leesville",2],["DeRidder High School","DeRidder",2]],
      "North and Central Louisiana": [["Ruston High School","Ruston",4],["Neville High School","Monroe",3],["Ouachita Parish High School","Monroe",3],["Alexandria Senior High School","Alexandria",2],["Pineville High School","Pineville",3]],
      "Shreveport-Bossier and Bayou": [["Evangel Christian Academy","Shreveport",4],["Parkway High School","Bossier City",3],["Airline High School","Bossier City",3],["Thibodaux High School","Thibodaux",3],["Terrebonne High School","Houma",2]]
    } },
    ME: { name: "Maine", regions: {
      "Southern Maine": [["Thornton Academy","Saco",5],["Portland High School","Portland",2],["Scarborough High School","Scarborough",3],["Cheverus High School","Portland",3],["Windham High School","Windham",3]],
      "Midcoast and Kennebec": [["Brunswick High School","Brunswick",2],["Mt. Ararat High School","Topsham",3],["Gardiner Area High School","Gardiner",2],["Cony High School","Augusta",2],["Messalonskee High School","Oakland",3]],
      "Western Maine": [["Oxford Hills Comprehensive High School","South Paris",3],["Edward Little High School","Auburn",3],["Gray-New Gloucester High School","Gray",2],["Leavitt Area High School","Turner",3],["Mountain Valley High School","Rumford",1]],
      "Eastern and Northern Maine": [["Bangor High School","Bangor",3],["Brewer High School","Brewer",3],["Hampden Academy","Hampden",3],["Presque Isle High School","Presque Isle",1],["John Bapst Memorial High School","Bangor",2]]
    } },
    MD: { name: "Maryland", regions: {
      "Baltimore City and Private Schools": [["Calvert Hall College High School","Towson",4],["Gilman School","Baltimore",3],["McDonogh School","Owings Mills",3],["Loyola Blakefield","Towson",2],["Dunbar High School","Baltimore",2]],
      "Washington Suburbs": [["DeMatha Catholic High School","Hyattsville",5],["Our Lady of Good Counsel High School","Olney",5],["Quince Orchard High School","Gaithersburg",4],["Northwest High School","Germantown",3],["Henry A. Wise Jr. High School","Upper Marlboro",3]],
      "Baltimore Suburbs": [["Westminster High School","Westminster",3],["Atholton High School","Columbia",2],["Oakland Mills High School","Columbia",1],["Dundalk High School","Baltimore",2],["Perry Hall High School","Baltimore",3]],
      "Western Maryland": [["Urbana High School","Ijamsville",3],["Linganore High School","Frederick",3],["South Hagerstown High School","Hagerstown",2],["Williamsport High School","Williamsport",3],["Allegany High School","Cumberland",2]],
      "Eastern Shore and Southern Maryland": [["Easton High School","Easton",3],["Kent Island High School","Stevensville",3],["Wicomico High School","Salisbury",2],["North Caroline High School","Ridgely",1],["Huntingtown High School","Huntingtown",3]]
    } },
    MA: { name: "Massachusetts", regions: {
      "Greater Boston": [["Xaverian Brothers High School","Westwood",4],["Boston Latin School","Boston",2],["Catholic Memorial School","West Roxbury",3],["Everett High School","Everett",4],["Brookline High School","Brookline",2]],
      "North Shore and Merrimack Valley": [["St. John's Prep","Danvers",4],["Central Catholic High School","Lawrence",4],["Lynn Classical High School","Lynn",2],["Marblehead High School","Marblehead",3],["Methuen High School","Methuen",3]],
      "South Shore and Southeast": [["Duxbury High School","Duxbury",3],["Brockton High School","Brockton",4],["Barnstable High School","Hyannis",3],["Bridgewater-Raynham Regional High School","Bridgewater",3],["Hingham High School","Hingham",3]],
      "Central Massachusetts": [["St. John's High School","Shrewsbury",4],["Shrewsbury High School","Shrewsbury",3],["Doherty Memorial High School","Worcester",2],["Leominster High School","Leominster",3],["Algonquin Regional High School","Northborough",2]],
      "Western Massachusetts": [["Longmeadow High School","Longmeadow",3],["Westfield High School","Westfield",3],["Agawam High School","Agawam",3],["Pittsfield High School","Pittsfield",1],["Springfield Central High School","Springfield",2]]
    } },
    MI: { name: "Michigan", regions: {
      "Detroit and Catholic League": [["Detroit Cass Technical High School","Detroit",4],["Detroit King High School","Detroit",4],["Detroit Catholic Central High School","Novi",5],["Brother Rice High School","Bloomfield Hills",4],["De La Salle Collegiate High School","Warren",4]],
      "Oakland County": [["Rochester Adams High School","Rochester Hills",3],["Clarkston High School","Clarkston",3],["Lake Orion High School","Lake Orion",3],["Orchard Lake St. Mary's Preparatory","Orchard Lake",4],["Birmingham Groves High School","Beverly Hills",2]],
      "Wayne and Washtenaw Counties": [["Belleville High School","Belleville",3],["Dearborn Fordson High School","Dearborn",3],["Saline High School","Saline",3],["Ann Arbor Pioneer High School","Ann Arbor",2],["Plymouth High School","Canton",2]],
      "West Michigan": [["Grand Rapids Catholic Central High School","Grand Rapids",4],["Rockford High School","Rockford",3],["Muskegon High School","Muskegon",4],["Grandville High School","Grandville",3],["Zeeland West High School","Zeeland",3]],
      "Mid-Michigan and Thumb": [["Grand Blanc High School","Grand Blanc",3],["Davison High School","Davison",2],["Midland High School","Midland",2],["Okemos High School","Okemos",2],["Frankenmuth High School","Frankenmuth",3]],
      "Southwest Michigan": [["Portage Central High School","Portage",3],["Mattawan High School","Mattawan",3],["Battle Creek Lakeview High School","Battle Creek",2],["Niles High School","Niles",2],["Lakeshore High School","Stevensville",2]],
      "Northern Michigan and Upper Peninsula": [["Traverse City West Senior High School","Traverse City",2],["Traverse City Central High School","Traverse City",2],["Petoskey High School","Petoskey",3],["Gaylord High School","Gaylord",2],["Marquette Senior High School","Marquette",2]]
    } },
    MN: { name: "Minnesota", regions: {
      "Minneapolis and West Metro": [["Edina High School","Edina",3],["Minnetonka High School","Minnetonka",4],["Eden Prairie High School","Eden Prairie",4],["Washburn High School","Minneapolis",2],["Bloomington Jefferson High School","Bloomington",3]],
      "North and East Metro": [["Totino-Grace High School","Fridley",4],["Cretin-Derham Hall High School","St. Paul",3],["Stillwater Area High School","Stillwater",3],["Anoka High School","Anoka",3],["Hastings High School","Hastings",2]],
      "Southern Minnesota": [["Rochester Mayo High School","Rochester",3],["Owatonna High School","Owatonna",3],["Mankato West High School","Mankato",3],["Faribault High School","Faribault",2],["Austin High School","Austin",2]],
      "Northern Minnesota": [["Duluth East High School","Duluth",3],["Hermantown High School","Hermantown",3],["Grand Rapids High School","Grand Rapids",2],["Cloquet High School","Cloquet",2],["Hibbing High School","Hibbing",1]],
      "Central and Western Minnesota": [["St. Cloud Technical High School","St. Cloud",2],["Rocori High School","Cold Spring",3],["Moorhead High School","Moorhead",3],["Fergus Falls High School","Fergus Falls",2],["Alexandria Area High School","Alexandria",3]]
    } },
    MS: { name: "Mississippi", regions: {
      "Jackson Metro": [["Madison Central High School","Madison",4],["Brandon High School","Brandon",4],["Clinton High School","Clinton",3],["Callaway High School","Jackson",2],["Pearl High School","Pearl",3]],
      "Gulf Coast": [["Ocean Springs High School","Ocean Springs",3],["Gulfport High School","Gulfport",3],["Biloxi High School","Biloxi",3],["Pascagoula High School","Pascagoula",3],["Harrison Central High School","Gulfport",2]],
      "Northeast Mississippi": [["Tupelo High School","Tupelo",4],["Oxford High School","Oxford",4],["Starkville High School","Starkville",3],["West Point High School","West Point",4],["Corinth High School","Corinth",3]],
      "Delta and North Mississippi": [["Southaven High School","Southaven",3],["Hernando High School","Hernando",3],["Greenwood High School","Greenwood",2],["Clarksdale High School","Clarksdale",2],["Cleveland High School","Cleveland",2]],
      "Pine Belt and Southwest": [["Oak Grove High School","Hattiesburg",4],["Petal High School","Petal",3],["Laurel High School","Laurel",3],["Hattiesburg High School","Hattiesburg",3],["Brookhaven High School","Brookhaven",3]],
      "East and Central Mississippi": [["Meridian High School","Meridian",3],["Philadelphia High School","Philadelphia",3],["Noxubee County High School","Macon",2],["Louisville High School","Louisville",3],["Newton County High School","Decatur",2]]
    } },
    MO: { name: "Missouri", regions: {
      "St. Louis Catholic and Prep": [["St. Louis University High School","St. Louis",3],["Christian Brothers College High School","St. Louis",4],["De Smet Jesuit High School","Creve Coeur",4],["Vianney High School","Kirkwood",4],["Chaminade College Preparatory School","Creve Coeur",3]],
      "St. Louis Suburbs": [["Lafayette High School","Wildwood",3],["Eureka High School","Eureka",3],["Lindbergh High School","St. Louis",3],["Webster Groves High School","Webster Groves",3],["Fort Zumwalt North High School","O'Fallon",3]],
      "Kansas City Area": [["Rockhurst High School","Kansas City",3],["Lee's Summit High School","Lee's Summit",4],["Blue Springs High School","Blue Springs",4],["Park Hill High School","Kansas City",3],["Liberty High School","Liberty",3]],
      "Central Missouri": [["Jefferson City High School","Jefferson City",3],["Rock Bridge High School","Columbia",3],["Hickman High School","Columbia",2],["Camdenton High School","Camdenton",2],["Smith-Cotton High School","Sedalia",2]],
      "Southwest Missouri": [["Webb City High School","Webb City",4],["Joplin High School","Joplin",3],["Carthage High School","Carthage",3],["Nixa High School","Nixa",3],["Ozark High School","Ozark",3]],
      "Southeast Missouri": [["Cape Girardeau Central High School","Cape Girardeau",2],["Poplar Bluff High School","Poplar Bluff",3],["Sikeston High School","Sikeston",3],["Farmington High School","Farmington",2],["Perryville High School","Perryville",3]]
    } },
    MT: { name: "Montana", regions: {
      "Southeast Montana": [["Billings Senior High School","Billings",3],["Billings West High School","Billings",3],["Billings Skyview High School","Billings",2],["Laurel High School","Laurel",2],["Sidney High School","Sidney",2]],
      "Southwest Montana": [["Bozeman High School","Bozeman",3],["Gallatin High School","Bozeman",3],["Belgrade High School","Belgrade",3],["Butte High School","Butte",3],["Livingston High School","Livingston",2]],
      "Western Montana": [["Missoula Sentinel High School","Missoula",3],["Missoula Hellgate High School","Missoula",2],["Glacier High School","Kalispell",3],["Flathead High School","Kalispell",3],["Whitefish High School","Whitefish",2]],
      "Central and North Montana": [["C.M. Russell High School","Great Falls",3],["Great Falls High School","Great Falls",2],["Helena Capital High School","Helena",4],["Helena High School","Helena",2],["Havre High School","Havre",2]]
    } },
    NE: { name: "Nebraska", regions: {
      "Omaha Metro": [["Omaha Westside High School","Omaha",3],["Millard South High School","Omaha",4],["Millard West High School","Omaha",3],["Creighton Preparatory School","Omaha",4],["Bellevue West High School","Bellevue",4]],
      "Omaha Suburbs": [["Gretna High School","Gretna",4],["Elkhorn High School","Elkhorn",3],["Papillion-La Vista High School","Papillion",3],["Bellevue East High School","Bellevue",2],["Omaha North High School","Omaha",2]],
      "Lincoln": [["Lincoln Southeast High School","Lincoln",3],["Lincoln East High School","Lincoln",3],["Lincoln Southwest High School","Lincoln",3],["Lincoln Northeast High School","Lincoln",2],["Lincoln Pius X High School","Lincoln",3]],
      "East and Central Nebraska": [["Norfolk High School","Norfolk",2],["Fremont High School","Fremont",3],["Kearney High School","Kearney",3],["Grand Island Senior High School","Grand Island",3],["Columbus High School","Columbus",2]],
      "West Nebraska": [["North Platte High School","North Platte",2],["Scottsbluff High School","Scottsbluff",3],["Gering High School","Gering",2],["McCook High School","McCook",2],["Alliance High School","Alliance",2]]
    } },
    NV: { name: "Nevada", regions: {
      "Las Vegas Central": [["Bishop Gorman High School","Las Vegas",5],["Faith Lutheran High School","Las Vegas",4],["Cimarron-Memorial High School","Las Vegas",3],["Desert Pines High School","Las Vegas",2],["Rancho High School","Las Vegas",2]],
      "Henderson and Southern Nevada": [["Liberty High School","Henderson",4],["Coronado High School","Henderson",4],["Basic High School","Henderson",3],["Boulder City High School","Boulder City",2],["Foothill High School","Henderson",3]],
      "Northwest Las Vegas": [["Shadow Ridge High School","Las Vegas",2],["Arbor View High School","Las Vegas",3],["Centennial High School","Las Vegas",3],["Palo Verde High School","Las Vegas",2],["Legacy High School","North Las Vegas",2]],
      "Northern Nevada": [["Reno High School","Reno",2],["Bishop Manogue High School","Reno",4],["Reed High School","Sparks",3],["Galena High School","Reno",2],["Carson High School","Carson City",3]]
    } },
    NH: { name: "New Hampshire", regions: {
      "Southern New Hampshire": [["Bedford High School","Bedford",3],["Londonderry High School","Londonderry",3],["Pinkerton Academy","Derry",3],["Salem High School","Salem",3],["Bishop Guertin High School","Nashua",3]],
      "Seacoast and Lakes": [["Portsmouth High School","Portsmouth",2],["Exeter High School","Exeter",3],["Dover High School","Dover",3],["Winnacunnet High School","Hampton",2],["Spaulding High School","Rochester",2]],
      "Central and Northern New Hampshire": [["Concord High School","Concord",3],["Manchester Central High School","Manchester",2],["Keene High School","Keene",2],["Plymouth Regional High School","Plymouth",1],["Lebanon High School","Lebanon",2]]
    } },
    NJ: { name: "New Jersey", regions: {
      "Non-Public Powers": [["Don Bosco Preparatory High School","Ramsey",5],["St. Peter's Preparatory School","Jersey City",4],["Bergen Catholic High School","Oradell",5],["Paramus Catholic High School","Paramus",4],["St. Joseph Regional High School","Montvale",4]],
      "Bergen and Passaic": [["Ramapo High School","Franklin Lakes",3],["Ridgewood High School","Ridgewood",3],["Hackensack High School","Hackensack",2],["Clifton High School","Clifton",2],["Paterson Eastside High School","Paterson",1]],
      "Hudson, Essex and Union": [["Union City High School","Union City",3],["Bayonne High School","Bayonne",3],["Irvington High School","Irvington",2],["Elizabeth High School","Elizabeth",3],["Newark East Side High School","Newark",2]],
      "Northwest and Suburban": [["Phillipsburg High School","Phillipsburg",3],["Montclair High School","Montclair",3],["Westfield High School","Westfield",2],["Bridgewater-Raritan High School","Bridgewater",2],["Delbarton School","Morristown",4]],
      "Jersey Shore": [["Toms River North High School","Toms River",3],["Southern Regional High School","Manahawkin",3],["Brick Memorial High School","Brick",2],["Manasquan High School","Manasquan",3],["Rumson-Fair Haven Regional High School","Rumson",3]],
      "Central Jersey": [["Piscataway High School","Piscataway",3],["East Brunswick High School","East Brunswick",3],["Old Bridge High School","Old Bridge",3],["Hillsborough High School","Hillsborough",2],["Sayreville War Memorial High School","Sayreville",3]],
      "South Jersey Camden and Burlington": [["Camden High School","Camden",3],["Lenape High School","Medford",3],["Washington Township High School","Sewell",3],["Hammonton High School","Hammonton",3],["Cherry Hill East High School","Cherry Hill",2]],
      "Cumberland and Atlantic": [["Millville Senior High School","Millville",4],["Vineland High School","Vineland",3],["Absegami High School","Galloway",2],["Egg Harbor Township High School","Egg Harbor Township",3],["Atlantic City High School","Atlantic City",2]]
    } },
    NM: { name: "New Mexico", regions: {
      "Albuquerque Metro": [["Rio Rancho High School","Rio Rancho",3],["Cleveland High School","Rio Rancho",3],["Eldorado High School","Albuquerque",2],["La Cueva High School","Albuquerque",3],["Volcano Vista High School","Albuquerque",3]],
      "Northern New Mexico": [["Los Alamos High School","Los Alamos",3],["Farmington High School","Farmington",3],["Aztec High School","Aztec",3],["Espanola Valley High School","Espanola",2],["Santa Fe High School","Santa Fe",2]],
      "Southern New Mexico": [["Las Cruces High School","Las Cruces",3],["Mayfield High School","Las Cruces",2],["Organ Mountain High School","Las Cruces",2],["Deming High School","Deming",1],["Alamogordo High School","Alamogordo",2]],
      "Eastern New Mexico": [["Hobbs High School","Hobbs",4],["Carlsbad High School","Carlsbad",3],["Artesia High School","Artesia",4],["Roswell High School","Roswell",2],["Clovis High School","Clovis",3]]
    } },
    NY: { name: "New York", regions: {
      "Section I (Lower Hudson)": [["Arlington High School","LaGrangeville",2],["Mahopac High School","Mahopac",3],["Carmel High School","Carmel",2],["Somers High School","Somers",2],["Yorktown High School","Yorktown Heights",2]],
      "Section II (Capital Region)": [["Shenendehowa High School","Clifton Park",3],["Troy High School","Troy",2],["Albany High School","Albany",2],["Colonie High School","Colonie",2],["Saratoga Springs High School","Saratoga Springs",3]],
      "Section III (Central NY)": [["Christian Brothers Academy","Syracuse",3],["Liverpool High School","Liverpool",2],["Proctor High School","Utica",2],["Henninger High School","Syracuse",2],["Cicero-North Syracuse High School","Cicero",3]],
      "Section IV (Southern Tier)": [["Binghamton High School","Binghamton",2],["Vestal High School","Vestal",2],["Union-Endicott High School","Endicott",2],["Chenango Forks High School","Binghamton",2],["Susquehanna Valley High School","Conklin",1]],
      "Section V (Rochester/Finger Lakes)": [["Pittsford Mendon High School","Pittsford",3],["Webster Thomas High School","Webster",3],["Victor High School","Victor",3],["Aquinas Institute","Rochester",3],["Churchville-Chili High School","Churchville",2]],
      "Section VI (Buffalo/Western NY)": [["Orchard Park High School","Orchard Park",3],["Williamsville North High School","Williamsville",3],["Canisius High School","Buffalo",3],["St. Francis High School","Athol Springs",4],["Lancaster High School","Lancaster",3]],
      "Section VIII (Nassau County)": [["Garden City High School","Garden City",3],["Massapequa High School","Massapequa",3],["Farmingdale High School","Farmingdale",3],["Syosset High School","Syosset",2],["Hicksville High School","Hicksville",2]],
      "Section IX (Mid-Hudson)": [["Newburgh Free Academy","Newburgh",3],["Monroe-Woodbury High School","Central Valley",3],["Kingston High School","Kingston",2],["Middletown High School","Middletown",2],["Pine Bush High School","Pine Bush",2]],
      "Section X (North Country)": [["Potsdam High School","Potsdam",1],["Massena High School","Massena",2],["Canton High School","Canton",1],["Ogdensburg Free Academy","Ogdensburg",1],["Malone High School","Malone",1]],
      "Section XI (Suffolk County)": [["Longwood High School","Middle Island",3],["Brentwood High School","Brentwood",3],["Sachem East High School","Farmingville",3],["Bay Shore High School","Bay Shore",3],["Riverhead High School","Riverhead",2]],
      "New York City (PSAL/CHSAA)": [["Erasmus Hall High School","Brooklyn",2],["Fort Hamilton High School","Brooklyn",2],["Xaverian High School","Brooklyn",3],["Cardinal Hayes High School","Bronx",3],["Monsignor Farrell High School","Staten Island",3]]
    } },
    NC: { name: "North Carolina", regions: {
      "Charlotte Metro": [["Mallard Creek High School","Charlotte",3],["Butler High School","Matthews",3],["Independence High School","Charlotte",3],["Hough High School","Cornelius",3],["Weddington High School","Weddington",3]],
      "Piedmont Triad": [["Dudley High School","Greensboro",3],["Mount Tabor High School","Winston-Salem",3],["Page High School","Greensboro",2],["Reynolds High School","Winston-Salem",3],["Grimsley High School","Greensboro",3]],
      "Triangle": [["Cary High School","Cary",3],["Green Hope High School","Cary",3],["Panther Creek High School","Cary",3],["Wake Forest High School","Wake Forest",3],["Hillside High School","Durham",2]],
      "Eastern North Carolina": [["J.H. Rose High School","Greenville",3],["Havelock High School","Havelock",2],["Hoggard High School","Wilmington",2],["Ashley High School","Wilmington",2],["Wallace-Rose Hill High School","Teachey",3]],
      "Western North Carolina": [["Asheville High School","Asheville",2],["T.C. Roberson High School","Asheville",2],["Hickory High School","Hickory",2],["Hendersonville High School","Hendersonville",3],["Shelby High School","Shelby",3]],
      "Sandhills": [["Pinecrest High School","Southern Pines",3],["Jack Britt High School","Fayetteville",2],["Terry Sanford High School","Fayetteville",2],["Scotland High School","Laurinburg",3],["Lumberton High School","Lumberton",2]]
    } },
    ND: { name: "North Dakota", regions: {
      "Western North Dakota": [["Dickinson High School","Dickinson",2],["Williston High School","Williston",2],["Watford City High School","Watford City",2],["Hazen High School","Hazen",2],["Beulah High School","Beulah",1]],
      "Central North Dakota": [["Bismarck High School","Bismarck",3],["Century High School","Bismarck",3],["Legacy High School","Bismarck",2],["Mandan High School","Mandan",2],["Jamestown High School","Jamestown",2]],
      "Northern North Dakota": [["Minot High School","Minot",2],["Magic City Campus High School","Minot",2],["Devils Lake High School","Devils Lake",2],["Rugby High School","Rugby",1],["Grafton High School","Grafton",1]],
      "Fargo Area": [["Fargo Davies High School","Fargo",4],["Fargo North High School","Fargo",2],["Fargo South High School","Fargo",2],["West Fargo High School","West Fargo",3],["Shanley High School","Fargo",3]],
      "Red River Valley": [["Grand Forks Central High School","Grand Forks",3],["Red River High School","Grand Forks",3],["Wahpeton High School","Wahpeton",2],["Valley City High School","Valley City",2],["West Fargo Sheyenne High School","West Fargo",3]]
    } },
    OH: { name: "Ohio", regions: {
      "Cleveland Area": [["St. Edward High School","Lakewood",5],["St. Ignatius High School","Cleveland",4],["Mentor High School","Mentor",3],["Avon High School","Avon",3],["Euclid High School","Euclid",2]],
      "Akron-Canton": [["Massillon Washington High School","Massillon",5],["Canton McKinley High School","Canton",4],["Archbishop Hoban High School","Akron",4],["Walsh Jesuit High School","Cuyahoga Falls",3],["Green High School","Uniontown",3]],
      "Columbus Area": [["Pickerington Central High School","Pickerington",4],["Upper Arlington High School","Upper Arlington",3],["Dublin Coffman High School","Dublin",3],["Hilliard Davidson High School","Hilliard",3],["Groveport Madison High School","Groveport",2]],
      "Cincinnati Area": [["Moeller High School","Cincinnati",5],["St. Xavier High School","Cincinnati",4],["Elder High School","Cincinnati",4],["Colerain High School","Cincinnati",4],["Winton Woods High School","Cincinnati",3]],
      "Dayton Area": [["Centerville High School","Centerville",3],["Wayne High School","Huber Heights",3],["Alter High School","Kettering",3],["Badin High School","Hamilton",4],["Springfield High School","Springfield",2]],
      "Toledo and Northwest Ohio": [["Whitmer High School","Toledo",3],["St. John's Jesuit High School","Toledo",3],["Bowsher High School","Toledo",1],["Perrysburg High School","Perrysburg",3],["Findlay High School","Findlay",3]],
      "Youngstown Area": [["Warren G. Harding High School","Warren",3],["Niles McKinley High School","Niles",2],["Boardman High School","Boardman",3],["Cardinal Mooney High School","Youngstown",3],["Austintown-Fitch High School","Austintown",2]],
      "Southeast Ohio": [["Marietta High School","Marietta",2],["Athens High School","Athens",2],["Gallia Academy High School","Gallipolis",2],["Zanesville High School","Zanesville",2],["Portsmouth High School","Portsmouth",2]]
    } },
    OK: { name: "Oklahoma", regions: {
      "Tulsa Area": [["Jenks High School","Jenks",5],["Union High School","Tulsa",5],["Broken Arrow High School","Broken Arrow",4],["Bixby High School","Bixby",4],["Booker T. Washington High School","Tulsa",3]],
      "Northeast Oklahoma": [["Owasso High School","Owasso",4],["Bartlesville High School","Bartlesville",3],["Sand Springs High School","Sand Springs",3],["Ponca City High School","Ponca City",3],["Stillwater High School","Stillwater",3]],
      "Oklahoma City Metro": [["Edmond Santa Fe High School","Edmond",3],["Norman North High School","Norman",3],["Mustang High School","Mustang",3],["Westmoore High School","Oklahoma City",3],["Bishop McGuinness High School","Oklahoma City",4]],
      "Southwest Oklahoma": [["Lawton High School","Lawton",2],["Altus High School","Altus",3],["Duncan High School","Duncan",2],["Elk City High School","Elk City",2],["Weatherford High School","Weatherford",2]],
      "Southeast Oklahoma": [["Ada High School","Ada",3],["McAlester High School","McAlester",2],["Durant High School","Durant",3],["Ardmore High School","Ardmore",2],["Muskogee High School","Muskogee",3]]
    } },
    OR: { name: "Oregon", regions: {
      "Portland Metro": [["Jesuit High School","Portland",4],["Central Catholic High School","Portland",4],["Lake Oswego High School","Lake Oswego",3],["Tualatin High School","Tualatin",3],["Sherwood High School","Sherwood",3]],
      "Willamette Valley": [["West Salem High School","Salem",3],["Sprague High School","Salem",3],["Corvallis High School","Corvallis",2],["Crescent Valley High School","Corvallis",2],["Albany High School","Albany",2]],
      "Lane County": [["Marist Catholic High School","Eugene",2],["Sheldon High School","Eugene",3],["South Eugene High School","Eugene",2],["Springfield High School","Springfield",2],["Thurston High School","Springfield",3]],
      "Southern Oregon": [["South Medford High School","Medford",3],["North Medford High School","Medford",2],["Grants Pass High School","Grants Pass",2],["Roseburg High School","Roseburg",2],["Crater High School","Central Point",2]],
      "Central and Eastern Oregon": [["Summit High School","Bend",3],["Mountain View High School","Bend",2],["Redmond High School","Redmond",2],["Hermiston High School","Hermiston",3],["Pendleton High School","Pendleton",2]]
    } },
    PA: { name: "Pennsylvania", regions: {
      "PIAA District 1": [["Downingtown West High School","Downingtown",3],["Coatesville Area High School","Coatesville",3],["Central Bucks West High School","Doylestown",3],["Unionville High School","Kennett Square",2],["Owen J. Roberts High School","Pottstown",2]],
      "PIAA District 2": [["Scranton Preparatory School","Scranton",2],["Dunmore High School","Dunmore",2],["Wyoming Valley West High School","Plymouth",2],["Valley View High School","Archbald",2],["Scranton High School","Scranton",1]],
      "PIAA District 3": [["Central Dauphin High School","Harrisburg",3],["Cedar Cliff High School","Camp Hill",2],["Manheim Central High School","Manheim",5],["Cumberland Valley High School","Mechanicsburg",3],["Dallastown Area High School","Dallastown",2]],
      "PIAA District 4": [["Jersey Shore Area High School","Jersey Shore",3],["Selinsgrove Area High School","Selinsgrove",3],["Mifflinburg Area High School","Mifflinburg",3],["Southern Columbia Area High School","Catawissa",4],["Montoursville Area High School","Montoursville",2]],
      "PIAA District 5": [["Bedford High School","Bedford",2],["Somerset Area High School","Somerset",2],["Berlin Brothersvalley High School","Berlin",2],["Meyersdale Area High School","Meyersdale",1],["Chestnut Ridge High School","Fishertown",2]],
      "PIAA District 6": [["Altoona Area High School","Altoona",3],["State College Area High School","State College",3],["Central Cambria High School","Ebensburg",2],["Penn Cambria High School","Cresson",2],["Bellefonte Area High School","Bellefonte",2]],
      "PIAA District 7 (WPIAL)": [["Pine-Richland High School","Gibsonia",4],["North Allegheny High School","Wexford",4],["Central Catholic High School","Pittsburgh",4],["Thomas Jefferson High School","Jefferson Hills",3],["Aliquippa High School","Aliquippa",4]],
      "PIAA District 9": [["Clearfield Area High School","Clearfield",3],["DuBois Area High School","DuBois",2],["Brookville Area High School","Brookville",2],["Punxsutawney Area High School","Punxsutawney",2],["Brockway Area High School","Brockway",1]],
      "PIAA District 10": [["Cathedral Preparatory School","Erie",3],["McDowell High School","Erie",3],["Meadville Area High School","Meadville",2],["Grove City Area High School","Grove City",3],["Slippery Rock Area High School","Slippery Rock",2]],
      "PIAA District 11": [["Parkland High School","Allentown",3],["Emmaus High School","Emmaus",3],["Easton Area High School","Easton",3],["Liberty High School","Bethlehem",2],["Allentown Central Catholic High School","Allentown",3]],
      "PIAA District 12 (Philadelphia)": [["St. Joseph's Preparatory School","Philadelphia",3],["Archbishop Wood High School","Warminster",4],["La Salle College High School","Wyndmoor",3],["Imhotep Institute Charter High School","Philadelphia",3],["Northeast High School","Philadelphia",1]]
    } },
    RI: { name: "Rhode Island", regions: {
      "Providence": [["La Salle Academy","Providence",3],["Classical High School","Providence",1],["Central High School","Providence",1],["Mount Pleasant High School","Providence",1],["Hope High School","Providence",1]],
      "Northern Rhode Island": [["Cumberland High School","Cumberland",3],["Lincoln High School","Lincoln",3],["Woonsocket High School","Woonsocket",2],["Burrillville High School","Burrillville",2],["Smithfield High School","Smithfield",2]],
      "Warwick and Cranston": [["Bishop Hendricken High School","Warwick",4],["Cranston West High School","Cranston",2],["Cranston East High School","Cranston",2],["Pilgrim High School","Warwick",2],["Toll Gate High School","Warwick",2]],
      "South County": [["South Kingstown High School","Wakefield",2],["North Kingstown High School","North Kingstown",3],["Westerly High School","Westerly",2],["Narragansett High School","Narragansett",2],["Chariho High School","Wood River Junction",2]],
      "East Bay": [["Barrington High School","Barrington",3],["Portsmouth High School","Portsmouth",2],["Rogers High School","Newport",2],["Tiverton High School","Tiverton",2],["Mt. Hope High School","Bristol",2]]
    } },
    SC: { name: "South Carolina", regions: {
      "Upstate": [["James F. Byrnes High School","Duncan",4],["Greer High School","Greer",3],["Southside High School","Greenville",2],["Wade Hampton High School","Greenville",2],["Mauldin High School","Mauldin",3]],
      "Midlands": [["Dutch Fork High School","Irmo",4],["Lexington High School","Lexington",3],["Chapin High School","Chapin",3],["Spring Valley High School","Columbia",2],["Blythewood High School","Blythewood",3]],
      "Piedmont": [["Northwestern High School","Rock Hill",4],["South Pointe High School","Rock Hill",3],["Rock Hill High School","Rock Hill",2],["Fort Mill High School","Fort Mill",3],["Gaffney High School","Gaffney",4]],
      "Lowcountry": [["Summerville High School","Summerville",3],["Fort Dorchester High School","North Charleston",3],["Stratford High School","Goose Creek",3],["Wando High School","Mount Pleasant",3],["Bishop England High School","Charleston",3]],
      "Pee Dee and Grand Strand": [["Dillon High School","Dillon",2],["Wilson High School","Florence",2],["West Florence High School","Florence",3],["Myrtle Beach High School","Myrtle Beach",3],["Conway High School","Conway",3]]
    } },
    SD: { name: "South Dakota", regions: {
      "Sioux Falls Metro": [["Harrisburg High School","Harrisburg",4],["O'Gorman High School","Sioux Falls",4],["Lincoln High School","Sioux Falls",3],["Roosevelt High School","Sioux Falls",2],["Washington High School","Sioux Falls",2]],
      "Eastern South Dakota": [["Brookings High School","Brookings",3],["Dakota Valley High School","North Sioux City",3],["Dell Rapids High School","Dell Rapids",3],["Madison High School","Madison",2],["Tea Area High School","Tea",4]],
      "Black Hills and West River": [["Rapid City Stevens High School","Rapid City",3],["Rapid City Central High School","Rapid City",2],["Spearfish High School","Spearfish",3],["Sturgis Brown High School","Sturgis",2],["Douglas High School","Box Elder",3]],
      "Central and Northern South Dakota": [["Aberdeen Central High School","Aberdeen",3],["Watertown High School","Watertown",2],["Mitchell High School","Mitchell",3],["T.F. Riggs High School","Pierre",2],["Yankton High School","Yankton",3]]
    } },
    TN: { name: "Tennessee", regions: {
      "Memphis Area": [["Memphis University School","Memphis",4],["Briarcrest Christian School","Eads",4],["Collierville High School","Collierville",3],["Cordova High School","Cordova",2],["Whitehaven High School","Memphis",2]],
      "Nashville Area": [["Lipscomb Academy","Nashville",4],["Ravenwood High School","Brentwood",4],["Oakland High School","Murfreesboro",4],["Pearl-Cohn High School","Nashville",2],["Station Camp High School","Gallatin",4]],
      "Knoxville Area": [["Maryville High School","Maryville",5],["Alcoa High School","Alcoa",4],["Knoxville Catholic High School","Knoxville",3],["Farragut High School","Farragut",3],["Powell High School","Powell",2]],
      "Chattanooga Area": [["McCallie School","Chattanooga",3],["Baylor School","Chattanooga",3],["Ooltewah High School","Ooltewah",3],["Soddy-Daisy High School","Soddy-Daisy",3],["Brainerd High School","Chattanooga",1]],
      "Tri-Cities and Northeast Tennessee": [["Greeneville High School","Greeneville",4],["Science Hill High School","Johnson City",3],["Dobyns-Bennett High School","Kingsport",4],["Elizabethton High School","Elizabethton",3],["Tennessee High School","Bristol",2]],
      "Upper Cumberland and Middle Tennessee": [["Cookeville High School","Cookeville",3],["Macon County High School","Lafayette",3],["Warren County High School","McMinnville",2],["Upperman High School","Baxter",2],["Livingston Academy","Livingston",2]],
      "West Tennessee": [["Haywood High School","Brownsville",3],["Union City High School","Union City",3],["Dyersburg High School","Dyersburg",3],["Milan High School","Milan",3],["Jackson Central-Merry High School","Jackson",2]]
    } },
    TX: { name: "Texas", regions: {
      "DFW North": [["Allen High School","Allen",5],["Denton Guyer High School","Denton",5],["Prosper High School","Prosper",4],["Lovejoy High School","Lucas",4],["Plano East Senior High School","Plano",3]],
      "DFW South": [["Duncanville High School","Duncanville",5],["Cedar Hill High School","Cedar Hill",4],["DeSoto High School","DeSoto",3],["Martin High School","Arlington",3],["Lancaster High School","Lancaster",3]],
      "Fort Worth and Tarrant County": [["Southlake Carroll High School","Southlake",5],["Aledo High School","Aledo",5],["Trinity High School","Euless",4],["North Crowley High School","Fort Worth",3],["Paschal High School","Fort Worth",2]],
      "Houston North": [["The Woodlands High School","The Woodlands",4],["Klein Collins High School","Spring",3],["Atascocita High School","Humble",3],["Humble High School","Humble",2],["Cypress Falls High School","Houston",2]],
      "Houston West and South": [["Katy High School","Katy",5],["Cinco Ranch High School","Katy",3],["Pearland High School","Pearland",3],["Travis High School","Richmond",3],["Dulles High School","Sugar Land",2]],
      "Austin Area": [["Lake Travis High School","Austin",4],["Westlake High School","Austin",4],["Round Rock High School","Round Rock",3],["Cedar Park High School","Cedar Park",3],["Austin High School","Austin",2]],
      "San Antonio Area": [["Steele High School","Cibolo",4],["Judson High School","Converse",3],["Brennan High School","San Antonio",3],["Alamo Heights High School","San Antonio",3],["Harlandale High School","San Antonio",2]],
      "Rio Grande Valley": [["Veterans Memorial High School","Mission",3],["McAllen Memorial High School","McAllen",2],["Hanna High School","Brownsville",2],["Harlingen High School","Harlingen",2],["PSJA North High School","Pharr",2]],
      "East Texas": [["Longview High School","Longview",4],["Carthage High School","Carthage",4],["Lufkin High School","Lufkin",3],["Texas High School","Texarkana",3],["John Tyler High School","Tyler",3]],
      "West Texas and Panhandle": [["Permian High School","Odessa",4],["Lee High School","Midland",3],["Amarillo High School","Amarillo",3],["Lubbock-Cooper High School","Lubbock",3],["Eastwood High School","El Paso",2]]
    } },
    UT: { name: "Utah", regions: {
      "Northern Wasatch Front": [["Bountiful High School","Bountiful",3],["Layton High School","Layton",3],["Northridge High School","Layton",2],["Fremont High School","Plain City",3],["Ogden High School","Ogden",2]],
      "Salt Lake Valley": [["Corner Canyon High School","Draper",4],["Brighton High School","Cottonwood Heights",3],["Skyline High School","Salt Lake City",3],["East High School","Salt Lake City",2],["Alta High School","Sandy",3]],
      "Utah County": [["Lone Peak High School","Highland",4],["American Fork High School","American Fork",4],["Timpview High School","Provo",4],["Orem High School","Orem",3],["Springville High School","Springville",3]],
      "Southern Utah": [["Dixie High School","St. George",3],["Desert Hills High School","St. George",3],["Snow Canyon High School","St. George",3],["Cedar High School","Cedar City",3],["Hurricane High School","Hurricane",2]],
      "Eastern and Rural Utah": [["Emery High School","Castle Dale",2],["Grand County High School","Moab",1],["Carbon High School","Price",2],["Uintah High School","Vernal",2],["Beaver High School","Beaver",2]]
    } },
    VT: { name: "Vermont", regions: {
      "Northwest Vermont": [["Rice Memorial High School","South Burlington",3],["Essex High School","Essex Junction",3],["Champlain Valley Union High School","Hinesburg",4],["Burlington High School","Burlington",2],["Colchester High School","Colchester",3]],
      "Central Vermont": [["Montpelier High School","Montpelier",2],["Spaulding High School","Barre",3],["Middlebury Union High School","Middlebury",3],["Mount Abraham Union High School","Bristol",2],["Harwood Union High School","Duxbury",2]],
      "Southern Vermont": [["Rutland High School","Rutland",3],["Burr and Burton Academy","Manchester",3],["Fair Haven Union High School","Fair Haven",2],["Brattleboro Union High School","Brattleboro",2],["Mount Anthony Union High School","Bennington",3]],
      "Northeast Kingdom and Upper Valley": [["St. Johnsbury Academy","St. Johnsbury",3],["Lyndon Institute","Lyndonville",2],["Lake Region Union High School","Orleans",2],["Lamoille Union High School","Hyde Park",2],["Hartford High School","White River Junction",2]]
    } },
    VA: { name: "Virginia", regions: {
      "Northern Virginia": [["Westfield High School","Chantilly",4],["Centreville High School","Clifton",3],["Battlefield High School","Haymarket",3],["Stone Bridge High School","Ashburn",3],["Lake Braddock Secondary School","Burke",3]],
      "Richmond Area": [["Highland Springs High School","Highland Springs",4],["Manchester High School","Midlothian",3],["Thomas Dale High School","Chester",3],["Hanover High School","Mechanicsville",3],["Lloyd C. Bird High School","Chesterfield",2]],
      "Hampton Roads": [["Oscar Smith High School","Chesapeake",4],["Phoebus High School","Hampton",3],["Princess Anne High School","Virginia Beach",3],["Churchland High School","Portsmouth",3],["Green Run High School","Virginia Beach",2]],
      "Southwest Virginia": [["Graham High School","Bluefield",3],["Gate City High School","Gate City",4],["Union High School","Big Stone Gap",4],["Lebanon High School","Lebanon",3],["Abingdon High School","Abingdon",3]],
      "Roanoke and Shenandoah Valley": [["Salem High School","Salem",4],["William Byrd High School","Vinton",3],["Lord Botetourt High School","Daleville",3],["Harrisonburg High School","Harrisonburg",3],["Heritage High School","Lynchburg",3]],
      "Tri-Cities and Southside": [["Hopewell High School","Hopewell",3],["Dinwiddie High School","Dinwiddie",2],["Petersburg High School","Petersburg",2],["Colonial Heights High School","Colonial Heights",3],["Prince George High School","Prince George",3]],
      "Fredericksburg Area": [["Colonial Forge High School","Stafford",3],["Brooke Point High School","Stafford",3],["Massaponax High School","Fredericksburg",3],["Riverbend High School","Fredericksburg",2],["Courtland High School","Spotsylvania",2]]
    } },
    WA: { name: "Washington", regions: {
      "Eastside and King County": [["Bellevue High School","Bellevue",5],["Skyline High School","Sammamish",3],["Eastlake High School","Sammamish",3],["Issaquah High School","Issaquah",3],["Mount Si High School","Snoqualmie",4]],
      "Seattle and South King County": [["Garfield High School","Seattle",2],["Ballard High School","Seattle",2],["Rainier Beach High School","Seattle",3],["Federal Way High School","Federal Way",3],["Kentwood High School","Covington",3]],
      "Pierce County": [["Graham-Kapowsin High School","Graham",4],["Bethel High School","Spanaway",3],["Puyallup High School","Puyallup",3],["Lakes High School","Lakewood",3],["Bellarmine Preparatory School","Tacoma",4]],
      "Snohomish County": [["Lake Stevens High School","Lake Stevens",4],["Archbishop Murphy High School","Everett",4],["Marysville Pilchuck High School","Marysville",4],["Snohomish High School","Snohomish",3],["Everett High School","Everett",2]],
      "Spokane Area": [["Gonzaga Preparatory School","Spokane",3],["Mead High School","Spokane",3],["Ferris High School","Spokane",3],["Central Valley High School","Spokane Valley",3],["University High School","Spokane Valley",2]],
      "Tri-Cities and Central Washington": [["Richland High School","Richland",3],["Kennewick High School","Kennewick",2],["Pasco High School","Pasco",2],["Eisenhower High School","Yakima",3],["Walla Walla High School","Walla Walla",3]],
      "Southwest Washington": [["Camas High School","Camas",4],["Skyview High School","Vancouver",3],["Union High School","Vancouver",3],["Kelso High School","Kelso",3],["Prairie High School","Brush Prairie",3]]
    } },
    WV: { name: "West Virginia", regions: {
      "Kanawha Valley": [["Capital High School","Charleston",3],["George Washington High School","Charleston",3],["South Charleston High School","South Charleston",3],["Nitro High School","Nitro",3],["Herbert Hoover High School","Elkview",2]],
      "Huntington and Southwest": [["Huntington High School","Huntington",3],["Spring Valley High School","Huntington",4],["Cabell Midland High School","Ona",4],["Hurricane High School","Hurricane",3],["Logan High School","Logan",2]],
      "Northern West Virginia": [["Wheeling Park High School","Wheeling",3],["Brooke High School","Wellsburg",3],["Bridgeport High School","Bridgeport",3],["Fairmont Senior High School","Fairmont",3],["Morgantown High School","Morgantown",3]],
      "Eastern Panhandle": [["Martinsburg High School","Martinsburg",3],["Jefferson High School","Shenandoah Junction",3],["Spring Mills High School","Martinsburg",3],["Musselman High School","Inwood",3],["Hedgesville High School","Hedgesville",2]],
      "Southern West Virginia": [["Bluefield High School","Bluefield",2],["Princeton High School","Princeton",3],["Oak Hill High School","Oak Hill",2],["Woodrow Wilson High School","Beckley",3],["Greenbrier East High School","Lewisburg",3]]
    } },
    WI: { name: "Wisconsin", regions: {
      "Milwaukee Area": [["Arrowhead High School","Hartland",4],["Catholic Memorial High School","Waukesha",4],["Muskego High School","Muskego",3],["Menomonee Falls High School","Menomonee Falls",3],["Marquette University High School","Milwaukee",3]],
      "Madison and Southern Wisconsin": [["Waunakee High School","Waunakee",4],["Verona Area High School","Verona",3],["Middleton High School","Middleton",3],["Madison West High School","Madison",2],["Janesville Parker High School","Janesville",2]],
      "Fox Valley and Northeast": [["Appleton North High School","Appleton",3],["Neenah High School","Neenah",3],["Kimberly High School","Kimberly",4],["Preble High School","Green Bay",3],["De Pere High School","De Pere",3]],
      "Western Wisconsin": [["Onalaska High School","Onalaska",4],["Holmen High School","Holmen",3],["Eau Claire Memorial High School","Eau Claire",3],["Menomonie High School","Menomonie",3],["Chippewa Falls High School","Chippewa Falls",3]],
      "Central and Northern Wisconsin": [["Stevens Point Area Senior High School","Stevens Point",3],["Wausau West High School","Wausau",3],["Marshfield High School","Marshfield",3],["Rhinelander High School","Rhinelander",2],["Merrill High School","Merrill",2]]
    } },
    WY: { name: "Wyoming", regions: {
      "Southeast Wyoming": [["Cheyenne Central High School","Cheyenne",3],["Cheyenne East High School","Cheyenne",3],["Cheyenne South High School","Cheyenne",2],["Laramie High School","Laramie",3],["Torrington High School","Torrington",2]],
      "Central Wyoming": [["Natrona County High School","Casper",3],["Kelly Walsh High School","Casper",3],["Douglas High School","Douglas",2],["Wheatland High School","Wheatland",2],["Glenrock High School","Glenrock",1]],
      "Northeast Wyoming": [["Thunder Basin High School","Gillette",4],["Campbell County High School","Gillette",3],["Sheridan High School","Sheridan",4],["Buffalo High School","Buffalo",3],["Sundance High School","Sundance",1]],
      "Northwest Wyoming": [["Cody High School","Cody",3],["Powell High School","Powell",3],["Riverton High School","Riverton",3],["Lander Valley High School","Lander",3],["Jackson Hole High School","Jackson",3]],
      "Southwest Wyoming": [["Rock Springs High School","Rock Springs",3],["Green River High School","Green River",3],["Evanston High School","Evanston",3],["Kemmerer High School","Kemmerer",1],["Star Valley High School","Afton",3]]
    } }
  };

  /* Where each college is, for the hometown pull on a recruit. */
  var COLLEGE_ST = {
    "Alabama": "AL", "Georgia": "GA", "Ohio State": "OH", "Michigan": "MI", "Texas": "TX", "Clemson": "SC", "Oregon": "OR", "Notre Dame": "IN",
    "LSU": "LA", "Oklahoma": "OK", "USC": "CA", "Penn State": "PA", "Florida State": "FL", "Tennessee": "TN", "Miami": "FL", "Texas A&M": "TX",
    "Ole Miss": "MS", "Washington": "WA", "Auburn": "AL", "Wisconsin": "WI", "Utah": "UT", "TCU": "TX", "UCLA": "CA", "Stanford": "CA",
    "Virginia Tech": "VA", "Louisville": "KY", "Iowa": "IA", "Kansas State": "KS", "Baylor": "TX", "Northwestern": "IL", "Duke": "NC",
    "Vanderbilt": "TN", "Boise State": "ID", "Syracuse": "NY", "Houston": "TX", "Memphis": "TN", "San Diego State": "CA", "Purdue": "IN",
    "Fresno State": "CA", "Toledo": "OH", "Wyoming": "WY", "North Dakota State": "ND", "James Madison": "VA", "Western Michigan": "MI",
    "Marshall": "WV", "Eastern Washington": "WA", "Harvard": "MA", "Samford": "AL", "Idaho": "ID", "Maine": "ME", "Grand Valley State": "MI",
    "Ferris State": "MI", "Saginaw Valley State": "MI", "Northern Michigan": "MI", "Ashland": "OH", "Wayne State": "MI", "Pittsburg State": "KS",
    "Northwest Missouri State": "MO", "Central Missouri": "MO", "Washburn": "KS", "Emporia State": "KS", "Nebraska-Kearney": "NE",
    "Slippery Rock": "PA", "Indiana (PA)": "PA", "Shepherd": "WV", "West Chester": "PA", "California (PA)": "PA", "Kutztown": "PA",
    "Angelo State": "TX", "West Texas A&M": "TX", "Midwestern State": "TX", "Western New Mexico": "NM", "Eastern New Mexico": "NM",
    "UT Permian Basin": "TX", "East Mississippi CC": "MS", "Northwest Mississippi CC": "MS", "Itawamba CC": "MS", "Mississippi Gulf Coast CC": "MS",
    "Hinds CC": "MS", "Jones College": "MS", "Garden City CC": "KS", "Hutchinson CC": "KS", "Butler CC": "KS", "Fort Scott CC": "KS",
    "Independence CC": "KS", "Coffeyville CC": "KS"
  };

  /* Share of the nation's recruits, for state rankings. */
  var BIG = { TX: 0.11, CA: 0.1, FL: 0.085, GA: 0.045, OH: 0.04, PA: 0.035, NY: 0.03, NJ: 0.03, IL: 0.03, MI: 0.028, NC: 0.03, AL: 0.025,
    LA: 0.022, TN: 0.022, VA: 0.022, SC: 0.02, MS: 0.015, IN: 0.022, MO: 0.018, WA: 0.015, AZ: 0.018, MD: 0.018 };
  /* Nine broad regions. Schools recruit hardest at home, then in their region. */
  var DIVISIONS = { NE: "ME NH VT MA RI CT", MA: "NY NJ PA DE MD WV VA", SE: "NC SC GA FL", DS: "AL MS TN KY AR LA", MW: "OH MI IN IL WI MN IA MO",
    PL: "KS NE SD ND", SW: "TX OK NM AZ", MT: "CO UT ID WY MT NV", PC: "CA OR WA AK HI" };
  var DIV_OF = {};
  Object.keys(DIVISIONS).forEach(function (d) { DIVISIONS[d].split(" ").forEach(function (st) { DIV_OF[st] = d; }); });
  /* 0 same state, 1 same region, 2 far away */
  function dist(a, b) { return a === b ? 0 : DIV_OF[a] && DIV_OF[a] === DIV_OF[b] ? 1 : 2; }
  function weight(st) { return BIG[st] || 0.008; }

  function states() { return Object.keys(STATES).sort(function (a, b) { return STATES[a].name < STATES[b].name ? -1 : 1; }); }
  function regions(st) { return STATES[st] ? Object.keys(STATES[st].regions) : []; }
  function schools(st, region) { return STATES[st] && STATES[st].regions[region] ? STATES[st].regions[region] : []; }
  function make(st, region, row) { return { st: st, state: STATES[st].name, region: region, name: row[0], city: row[1], p: row[2] }; }
  function find(st, region, name) {
    var list = schools(st, region);
    for (var i = 0; i < list.length; i++) if (list[i][0] === name) return make(st, region, list[i]);
    return null;
  }
  function random(rnd, st) {
    var s = st && STATES[st] ? st : states()[Math.floor(rnd() * states().length)];
    var rg = regions(s), r = rg[Math.floor(rnd() * rg.length)], list = schools(s, r);
    return make(s, r, list[Math.floor(rnd() * list.length)]);
  }
  function count() { var n = 0; states().forEach(function (st) { regions(st).forEach(function (r) { n += schools(st, r).length; }); }); return n; }

  /* Roughly where a recruiting grade lands among the nation's quarterbacks. */
  function natRank(score) {
    var t = [[99.5, 1], [97, 4], [95, 18], [92, 45], [89, 110], [85, 320], [81.5, 700], [78, 1300], [75.5, 2200], [70, 4500], [60, 9000]];
    for (var i = 1; i < t.length; i++) if (score >= t[i][0]) {
      var a = t[i - 1], b = t[i], f = (a[0] - score) / (a[0] - b[0]);
      return Math.round(a[1] * Math.pow(b[1] / a[1], f));
    }
    return 9000;
  }
  function stateRank(score, st) { return Math.max(1, Math.round(natRank(score) * weight(st) * 0.9)); }

  var api = { STATES: STATES, COLLEGE_ST: COLLEGE_ST, states: states, regions: regions, schools: schools, find: find, random: random,
    count: count, dist: dist, natRank: natRank, stateRank: stateRank, weight: weight };
  root.QBHighSchools = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
