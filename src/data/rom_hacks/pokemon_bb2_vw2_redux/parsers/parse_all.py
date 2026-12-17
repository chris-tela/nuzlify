"""Run every BB2/VW2 Redux parser in order."""
from parse_overlay import main as overlay_main
from parse_special_encounters import main as specials_main
from parse_wiki_encounters import main as wild_main
from parse_wiki_trainers import main as trainers_main

if __name__ == "__main__":
    wild_main()
    specials_main()
    trainers_main()
    overlay_main()
