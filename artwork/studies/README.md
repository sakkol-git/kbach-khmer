# Studies

129 drawings of named Khmer ornaments and national or heritage objects, made by an AI to test the whole path from an SVG file to the
catalog and the package. **No Khmer artist or specialist has reviewed them.**

- `<id>.svg` is the drawing: one color, filled shapes only. A border or pattern file holds one
  repeat unit. A pattern also joins from top to bottom.
- `records.json` is the record of each piece: names, family, summary, creator, source, reuse terms,
  permission, cultural statements with source and scope, open questions and smallest size.

After changing either, run:

```bash
pnpm build:studies
```

To send them through Studio's test accounts on a local or demo API:

```bash
pnpm submit:studies --api http://localhost:8085
```

The script leaves out repeating patterns, because the API does not accept them yet. Every review it
records says that it is simulated. A real release needs a real reviewer.

## Names

The Khmer names come from published sources, given in each record. The romanized spellings are
approximate and were made for this project, except where a record's sources use them.

One drawing may stand for a name that a source uses twice, such as ផ្កាម្រេច in the embroidery book.
The Phni Voa border also stands for the embroidery book's pattern no. 4 in Part I.

### Drawings with no confirmed Khmer name

- `naga-back-border`: Naga's back border
- `lotus-petal-side`: Lotus petal, side view
- `trading-ship`: Ship
- `flower-mound`: Flower mound
- `temple`: Temple
- `crocodile-banner`: Crocodile banner

### Names found but not drawn

No source describes or clearly shows these forms, so nothing was drawn for them.

- **កញ្ចាំង:** listed among the smaller ornaments by One News Asia. A Khmer dictionary says that it is a
  pattern often made of thin brass, but does not give its shape.
- **ចង្វាយ:** a motif that rises from the foot of a column in banana-trunk carving (AMS Khmer
  Civilization). Its shape is not described.
- **ស្វាហម:** named in palm-leaf work by Yosothor. Its shape is not described.
- **ល្បត់ពស់:** named as a pressed pottery pattern by Yosothor. Its shape is not described.
- **ផ្កាភ្ញី:** named on hol silk by Koh Santepheap Daily. No fixed form is given.

### Questions about the first ten

- **Naga's back border:** the project list has ក្បាច់ស្នងនាគ. No source was found for it, so the
  record has no Khmer name.
- **Garuda:** គ្រុឌ names the figure. No source was found for ក្បាច់គ្រុឌ as a pattern name.
- **Bodhi leaf:** ស្លឹកឈើ is the general word for a leaf, not a name for this shape.
- **Phni Tes border:** the waving stem looks close to Phni Voa.

### Open questions in the records

Each question below needs a Khmer specialist or proofreader.

- `phni-tes-border` (ក្បាច់ភ្ញីទេស): The stem looks close to Phni Voa. A specialist should confirm that this drawing belongs to Phni Tes.
- `phni-phleung-border` (ក្បាច់ភ្ញីភ្លើង): Is this pattern suitable for everyday web pages, given its link with ceremonies?
- `romyol-flower-border` (ក្បាច់ផ្ការំយោល): The exact hibiscus species and the usual form of this ornament need checking.
- `naga-back-border`: The project list has the name ក្បាច់ស្នងនាគ. No source was found for it, and it may be a misspelling, so the Khmer name is left empty.
- `garuda` (គ្រុឌ): No source was found for ក្បាច់គ្រុឌ as the name of a pattern. គ្រុឌ names the figure only.
- `bodhi-leaf` (ស្លឹកឈើ): ស្លឹកឈើ is the general word for a tree leaf, taken from the project list. A specific Khmer name for this shape is still needed.
- `lotus-petal-side`: No Khmer name was found for this shape on its own. The existing goose tail study records a name used in Phni Phleung.
- `snail-shell-border` (ក្បាច់គូទខ្យង): Whether ក្បាច់គូទខ្យង and vong hien name the same shape needs a specialist.
- `fish-teeth-border` (ក្បាច់ធ្មេញត្រី): The source gives the name but does not describe the shape. A specialist should confirm the usual form.
- `buffalo-teeth-border` (ក្បាច់ធ្មេញក្របី): The source gives the name but does not describe the shape. A specialist should confirm the usual form.
- `saw-teeth-border` (ធ្មេញរណា): The source writes ធ្មេញរណា. Another spelling, រណារ, may be the standard one. A Khmer proofreader should confirm it. The source gives the name but does not describe the shape. A specialist should confirm the usual form.
- `stamen-border` (ក្បាច់កេសរ): The source gives the name but does not describe the shape. A specialist should confirm the usual form.
- `bamboo-husk-border` (សំបកទំពាំង): The source gives the name but does not describe the shape. A specialist should confirm the usual form.
- `sugarcane-node-border` (ថ្នាំងអំពៅ): The source gives the name but does not describe the shape. A specialist should confirm the usual form.
- `diamond-border` (ច័ក្កច័ន): The name was read as a diamond shape. A specialist should confirm the meaning and the usual form.
- `dok-chan-angkor-border` (ក្បាច់ដកចាន់អង្គរ): The source gives the name but does not describe the shape. A specialist should confirm the usual form.
- `scattered-stars-border` (ក្បាច់រាយផ្កាយ): The Khmer name speaks of stars and the French name of a ceiling rose. A specialist should confirm the usual form.
- `chan-lantern-border` (ក្បាច់គោមផ្កាចន្ទន៍): The book uses this name twice, in Part I no. 5 and Part II no. 26, with different French names. One drawing stands for both.
- `checkered-border` (ក្បាច់ប្រចាំយាម): The Khmer name may also mean one flower set at fixed points. A specialist should confirm the usual form.
- `jasmine-net-pattern` (ក្បាច់ក្រឡាផ្កាម្លិះ): The source gives the name but does not say whether the net fills a surface or only a band. A specialist should confirm the usual form.
- `embroidered-screen-border` (ក្បាច់ភុតតាន): The source gives the name but does not describe the shape. A specialist should confirm the usual form.
- `jewelled-tiara-border` (ក្បាច់មណីពន្ធ): The source gives the name but does not describe the shape. A specialist should confirm the usual form.
- `peacock-wing-border` (ក្បាច់គ្រីបក្ងោក): The Khmer name speaks of a peacock and the French name of a climbing flower. A specialist should confirm what the pattern shows.
- `young-naga-border` (ក្បាច់កូននាគ): The book uses this name twice, in Part I no. 7 and Part II no. 21, where it is a hood. One drawing stands for both.
- `algae-border` (ក្បាច់ផ្កាសារ៉ាយ): The book uses this name twice, in Part II nos. 29 and 37. One drawing stands for both.
- `vine-flower-border` (ក្បាច់ភ្ញីវល្លិក្លាយ): Part II no. 36 prints the last word as ក្កាយ, which looks like a printing error for ក្លាយ. A Khmer proofreader should confirm it.
- `phni-stem-border` (ក្បាច់ទងភ្ញី): The Khmer name speaks of a phni stem and the French name of water hyacinth leaves. A specialist should confirm the form.
- `silk-lantern-border` (គោម): The source gives the name but does not describe the shape. A specialist should confirm the usual form.
- `naga-scale-border` (ក្បាច់ស្រកានាគ): The article links this pattern to a checkered weave. A specialist should confirm whether it should look like scales or like squares.
- `hem-border` (រងជើង): The article names the band but does not describe its motifs. A specialist should confirm a usual arrangement.
- `dot-row-border` (ក្បាច់ជួរចុច): The source gives the name but does not describe the shape. A specialist should confirm the usual form.
- `entwined-naga-border` (ក្បាច់នាគព័ន្ធ): The source gives the name but does not describe the shape. A specialist should confirm the usual form.
- `water-chestnut-flower` (ក្បាច់ក្រចាប់): Part I no. 8 names the nut and Part II no. 24 the flower. This drawing shows the flower.
- `cassia-flower` (ក្បាច់ផ្កាដង្ហិគ): The Khmer name and the French name may not mean the same plant. A specialist should confirm which plant the pattern shows.
- `pumpkin-flower` (ក្បាច់ផ្ការពៅ): The book writes ផ្ការពៅ. The usual word for pumpkin is ល្ពៅ. A Khmer proofreader should confirm the spelling.
- `angkunh-flower` (ក្បាច់ផ្កាអង្គុញ): The French name is cajuput, but one Khmer plant list uses វល្លិ៍អង្គុញ for a different climbing plant. A specialist should confirm the plant.
- `fishtail-palm` (ក្បាច់ផ្ការទន្សៃ): The Khmer name and the French name may not mean the same plant. A specialist should confirm which plant the pattern shows.
- `pepper-flower` (ក្បាច់ផ្កាម្រេច): The book uses this name twice, in Part I no. 10a and Part II no. 16. One drawing stands for both.
- `thorn-apple-flower` (ក្បាច់ហូតែង): The French name means the thorny fruit of the thorn apple. This drawing shows the flower. A specialist should confirm which part the pattern shows.
- `thorn-apple-variant` (ក្បាច់ហួតែងក្លាយ): The Khmer name means a variant of the thorn apple pattern, but the French name is a different plant. A specialist should confirm the form. The book writes ហូតែង in one line and ហួតែង in the next. A Khmer proofreader should confirm the spelling.
- `kadamba-flower` (ផ្កាក្ទម្ព): The Khmer spelling suggests the kadamba tree, but the French name only says celestial tree. A specialist should confirm it.
- `morning-star` (ផ្កាព្រឹក): The Khmer name uses the word for flower and the French name the word for star. A specialist should confirm the usual form.
- `elephant-trunk-flower` (ក្បាច់ផ្កាប្រមោយដំរី): The Khmer name and the French name may not mean the same plant. A specialist should confirm which plant the pattern shows.
- `popech-changva-flower` (ក្បាច់ផ្កាពពេចចង្វា): The Khmer name and the French name may not mean the same plant. A specialist should confirm which plant the pattern shows.
- `mangosteen-flower` (ក្បាច់ផ្កាមង្ឈុត): The name is given as the book prints it. The usual spelling is probably ផ្កាមង្ឃុត. A Khmer proofreader should confirm it.
- `wishing-tree` (ក្បាច់ផ្កាកល្បព្រឹក្ស): The book names the flower of this mythical tree. This drawing shows the tree. A specialist should confirm the usual form.
- `passion-flower` (ក្បាច់ផ្ការ័ក): The Khmer name and the French name may not mean the same plant. A specialist should confirm which plant the pattern shows.
- `hollyhock-flower` (ក្បាច់ផ្កាបារិច្ឆត្តកព្រឹក្ស): The Khmer name belongs to a heavenly tree in Buddhist texts, but the French name is hollyhock. A specialist should confirm which one the pattern shows.
- `tuberose-flower` (ក្បាច់ផ្កាម្លិះផ្កុល): The Khmer name and the French name may not mean the same plant. A specialist should confirm which plant the pattern shows.
- `knok-flower` (ក្បាច់ក្នក): The French name means a flower of the pea family. The Khmer word may name something else. A specialist should confirm it.
- `sarpeusot-umbel` (ក្បាច់សារពើសូត្រ): The Khmer name and the French name do not clearly match. A specialist should confirm the meaning and the form.
- `hibiscus-flower` (ក្បាច់ផ្កាមាលតី): The Khmer name and the French name may not mean the same plant. A specialist should confirm which plant the pattern shows.
- `arrowhead-flower` (ក្បាច់ផ្កាកណ្តៀង): The Khmer name and the French name may not mean the same plant. A specialist should confirm which plant the pattern shows.
- `gardenia-flower` (ក្បាច់ផ្កាមាលតីក្លាយ): The Khmer name means a variant of the malati flower, but the French name is gardenia. A specialist should confirm the form.
- `pomegranate-flower` (ផ្កាទទឹម): The entry gives no plant name in another language. A specialist should confirm the woven form.
- `spider` (ពីងពាង): The source gives the name but does not describe the shape. A specialist should confirm the usual form.
- `turtle` (អណ្ដើក): The source gives the name but does not describe the shape. A specialist should confirm the usual form.
- `elephant` (ដំរី): The source gives the name but does not describe the shape. A specialist should confirm the usual form.
- `celestial-dancer` (ក្បាច់ទេពរបាំ): The hand and foot positions need a check by a Khmer dance specialist. The figure may need rules for respectful use. A specialist should advise.
- `nilabaddha-monkey` (ក្បាច់នីលព័ទ្ធ): The right crown, colors and marks for this hero need a check by a specialist in masks or the Reamker.
- `royal-lion` (ក្បាច់រាជសីហ៍): A specialist should confirm the usual pose and mane.
- `trading-ship`: No Khmer spelling was found in the sources used. A Khmer proofreader should give the name.
- `flower-mound`: No Khmer spelling was found in the sources used. A Khmer proofreader should give the name.
- `temple`: No Khmer spelling was found in the sources used. A Khmer proofreader should give the name.
- `crocodile-banner`: No Khmer spelling was found in the sources used. A Khmer proofreader should give the name.
- `leaf-crested-naga` (នាគសន្លឹក): The article does not say what the leaf in the name means. A specialist should confirm the crest.
- `shoot` (ក្បាច់កំពូលរាងពន្លក): The article gives little detail about the shape. A specialist should confirm it.
- `amalaka` (អាមលក): The article describes an Indian form. A specialist should confirm how it was used on Khmer temples.
- `trident` (ត្រីសូល៍): A trident is a religious symbol. A specialist should advise on respectful use.
- `vajra` (វជ្រ): A vajra is a religious symbol. A specialist should advise on respectful use.
- `triratna` (ត្រីរត្ន): This is a Buddhist symbol. A specialist should confirm its Khmer form and advise on respectful use.
- `makara` (មករ): The source lists the figure but not one fixed form. A specialist should confirm the form and where it is suitable.
- `kala-face` (ក្បាលខាប): ក្បាលខាប was read as the kala face. A specialist should confirm that they are the same. The source lists the figure but not one fixed form. A specialist should confirm the form and where it is suitable.
- `rahu` (រាហូ): The source lists the figure but not one fixed form. A specialist should confirm the form and where it is suitable. The figure may need rules for respectful use. A specialist should advise.
- `kouprey` (គោព្រៃ): The horns and dewlap were drawn from general knowledge of the species, without a checked reference photo.
- `giant-ibis` (ត្រយ៉ង): A Khmer artist should check the proportions and the added kbach curls.
- `royal-turtle` (អណ្ដើកសរសៃ): The report names the species Batagur baska, while other sources use Batagur affinis. A biologist should confirm which one is meant.
- `giant-barb` (ត្រីគល់រាំង): A Khmer artist should check the proportions and the added kbach curls.
- `romduol` (ផ្ការំដួល): The report names the species Mitrella mesnyi, while Wikipedia uses Sphaerocoryne affinis. A botanist should confirm the species and the petal shape.
- `chicken-egg-banana` (ចេកពងមាន់): The exact shape of this variety should be compared with real fruit.
- `angkor-wat` (អង្គរវត្ត): Is a national symbol suitable for everyday interface use? The Ministry of Culture and Fine Arts should be asked.
- `apsara-dancer` (អប្សរា): A classical dance teacher should check the hand gesture, the crown and the costume.
- `chapei` (ចាប៉ីដងវែង): A chapei player or maker should check the body, bridge and peg positions.
- `lkhon-khol-mask` (ល្ខោនខោល): ល្ខោនខោល names the dance. A checked Khmer name for the mask is still needed. These masks have a ritual role. The Wat Svay Andet community should be asked how they may be shown.
- `krama` (ក្រមា): A Khmer artist should check the check size and the way the cloth is tied.
- `musical-kite` (ខ្លែងឯក): No clear reference photo was found. A kite maker should check the outline, the ek and the tails.
- `racing-boat` (ទូក): ទូក is the general word for a boat. A specific name for a racing boat is still needed.
- `sacred-goose` (ហង្ស): The Khmer spelling and the usual tail form should be checked by a specialist.
- `guardian-lion` (សិង្ហ): Angkor Database spells the name សិង្គ. The spelling សិង្ហ used here needs a specialist’s confirmation.
- `baysey` (បាយសី): Which number of tiers suits general use? The number can depend on the ceremony.
- `popil` (ពពិល): An achar or wedding specialist should check where the candle sits on the plate.
- `ox-cart` (រទេះគោ): No source was found that describes the curve of the shaft. A cart maker should check it.
- `fishing-basket` (អង្រុត): A Khmer artist should check the proportions and the weaving of the bands.
