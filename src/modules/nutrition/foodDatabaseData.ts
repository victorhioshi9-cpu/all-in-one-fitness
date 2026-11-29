/**
 * foodDatabaseData.ts
 * ----------------------------------------------------------------------------
 * Base ampliada de alimentos (valores APROXIMADOS por 100 g / 100 ml, o por
 * unidad cuando la columna u = "u"), basada en tablas de composición habituales
 * (USDA / tablas peruanas). Pueden variar según marca, cocción y receta: el
 * usuario puede editar o crear los suyos.
 *
 * Formato por línea:  Nombre|u|porción|kcal|prot|carb|grasa|fibra
 *   u: g | ml | u (unidad)       porción: tamaño de porción típico (g/ml/nº)
 */
export const FOOD_DB_RAW = `
# ---------------- CARNES Y AVES ----------------
Lomo de res crudo|g|150|143|21|0|6|0
Lomo de res cocido|g|150|217|30|0|10|0
Bistec de res a la plancha|g|150|250|29|0|15|0
Carne molida de res cruda (15% grasa)|g|150|215|18|0|15|0
Carne molida de res cocida|g|150|250|26|0|15|0
Hígado de res cocido|g|100|175|27|4|5|0
Corazón de res cocido|g|100|165|28|0.1|5|0
Bofe de res cocido|g|100|110|17|0|4|0
Chuleta de cerdo a la plancha|g|150|231|26|0|14|0
Lomo de cerdo cocido|g|150|200|28|0|9|0
Panceta de cerdo|g|50|518|9|0|53|0
Chicharrón de cerdo|g|100|480|30|0|40|0
Cordero cocido|g|150|294|25|0|21|0
Cuy asado|g|150|180|20|0|11|0
Muslo de pollo con piel cocido|g|150|229|25|0|14|0
Muslo de pollo sin piel cocido|g|150|177|26|0|8|0
Pierna de pollo con piel frita|g|150|260|24|5|16|0
Ala de pollo frita|g|100|290|27|8|18|0
Pollo entero asado con piel|g|150|215|27|0|12|0
Pechuga de pollo a la plancha|g|150|165|31|0|3.6|0
Pechuga de pollo empanizada frita|g|150|260|22|14|13|0.5
Pollo a la brasa (presa promedio)|g|200|220|24|1|13|0
Carne de pavo molida cocida|g|150|203|27|0|10|0
Pato asado|g|100|337|19|0|28|0
Jamón cocido|g|50|107|17|1.5|3.5|0
Jamón serrano|g|50|241|31|0|13|0
Salchicha de pollo|u|1|110|5|3|9|0
Hot dog (salchicha de res)|u|1|150|5.5|2|13|0
Tocino frito|g|20|541|37|1.4|42|0
Chorizo|g|50|455|24|2|38|0
Mortadela|g|50|311|12|3|27|0
Nuggets de pollo|g|100|296|15|18|18|1
Hamburguesa de res casera cocida|g|120|254|17|0|20|0
Carne seca / cecina|g|50|410|55|3|19|0
# ---------------- PESCADOS Y MARISCOS ----------------
Pescado blanco a la plancha|g|150|105|22|0|1.5|0
Bonito crudo|g|150|145|24|0|5|0
Jurel crudo|g|150|110|21|0|3|0
Jurel frito|g|150|230|25|8|11|0
Caballa cruda|g|150|205|19|0|14|0
Corvina cruda|g|150|90|18|0|1.5|0
Corvina frita|g|150|190|22|6|8|0
Lenguado cocido|g|150|86|18|0|1.3|0
Tilapia cocida|g|150|128|26|0|2.7|0
Trucha cocida|g|150|168|24|0|7.5|0
Pejerrey frito|g|100|230|20|8|13|0
Sardina en lata (aceite)|g|100|208|25|0|11|0
Sardina en lata (tomate)|g|100|170|17|1|11|0
Atún fresco cocido|g|150|184|29|0|7|0
Atún en aceite (lata)|g|100|198|29|0|8|0
Pescado frito empanizado|g|150|250|18|14|14|0.5
Camarones cocidos|g|100|99|24|0.2|0.3|0
Langostinos cocidos|g|100|112|24|0|1|0
Pulpo cocido|g|100|164|30|4.4|2|0
Calamar frito|g|100|175|15|8|9|0
Conchas negras|g|100|85|13|3|2|0
Choros (mejillones) cocidos|g|100|172|24|7|4.5|0
Conchas de abanico cocidas|g|100|111|20|5|1|0
Cangrejo cocido|g|100|97|19|0|1.5|0
Surimi / kanikama|g|50|95|8|10|0.5|0
Machas cocidas|g|100|74|13|2|1|0
# ---------------- HUEVOS Y LÁCTEOS ----------------
Huevo frito|u|1|90|6.3|0.4|7|0
Huevo de codorniz|u|1|14|1.2|0.04|1|0
Tortilla de huevo (2 huevos)|g|120|190|13|1|15|0
Yema de huevo|u|1|55|2.7|0.6|4.5|0
Leche semidescremada|ml|200|46|3.4|4.8|1.5|0
Leche en polvo entera|g|30|496|26|38|27|0
Leche condensada|g|30|321|8|54|8.7|0
Leche de almendra sin azúcar|ml|200|15|0.6|0.3|1.2|0.2
Leche de soya|ml|200|54|3.3|6|1.8|0.6
Leche de avena|ml|200|47|1|7|1.5|0.8
Leche de coco|ml|100|230|2.3|6|24|2.2
Yogur natural entero|g|150|61|3.5|4.7|3.3|0
Yogur natural descremado|g|150|45|4.3|6|0.2|0
Yogur de fresa (batido)|g|150|90|3|15|2|0
Yogur bebible|ml|200|75|2.8|13|1.5|0
Kéfir|ml|200|55|3.3|4.5|3|0
Queso parmesano|g|20|431|38|4|29|0
Queso cheddar|g|30|403|25|1.3|33|0
Queso edam|g|30|357|25|1.4|28|0
Queso paria|g|50|265|18|3|20|0
Queso andino|g|50|300|20|2|23|0
Queso crema|g|30|342|6|4|34|0
Queso ricotta|g|100|174|11|3|13|0
Requesón|g|100|98|11|3.4|4.3|0
Crema de leche|g|15|340|2|3|36|0
Helado de vainilla|g|100|207|3.5|24|11|0.7
Mantequilla light|g|10|370|0.5|1|40|0
Margarina|g|10|717|0.2|0.7|80|0
# ---------------- CEREALES, PANES Y TUBÉRCULOS ----------------
Arroz blanco crudo|g|75|360|7|79|0.6|1.3
Arroz integral crudo|g|75|370|7.9|77|2.9|3.5
Arroz graneado (con aceite)|g|150|160|3|30|3|0.5
Arroz con leche|g|150|130|3|23|3|0.2
Arroz inflado|g|30|387|6|87|1|1
Pan de molde blanco (rebanada)|u|1|75|2.5|14|1|0.6
Pan de molde integral (rebanada)|u|1|70|3.5|12|1|2
Pan ciabatta|g|50|271|9|52|3|2
Pan pita|g|50|275|9|55|1.2|2
Pan de yema|u|1|120|3|20|3|0.5
Pan con chicharrón (sin camote)|u|1|420|20|35|22|2
Tostada integral|u|1|35|1.5|6|0.6|1
Croissant|u|1|230|4.7|26|12|1.5
Bagel|u|1|270|10|53|1.5|2.3
Tortilla de trigo|u|1|140|4|24|3.5|1.5
Tortilla de maíz|u|1|55|1.4|11|0.7|1.5
Galleta de soda|g|30|430|9|71|12|2.5
Galleta dulce (tipo María)|g|30|440|7|74|13|2
Galleta rellena de chocolate|g|30|480|5|68|21|2
Cereal de maíz (corn flakes)|g|30|357|7|84|0.4|3
Granola|g|40|471|10|64|20|7
Avena en hojuelas|g|40|379|13|68|6.5|10
Harina de trigo|g|30|364|10|76|1|2.7
Harina de maíz|g|30|361|7|77|3.9|7
Maicena|g|10|381|0.3|91|0.1|0.9
Fideos crudos|g|80|371|13|75|1.5|3
Fideos de arroz cocidos|g|100|109|0.9|25|0.2|1
Espagueti integral cocido|g|150|124|5.3|26|0.5|4.5
Tallarines verdes (con bistec)|g|300|185|10|24|5.5|2
Tallarín saltado de pollo|g|300|175|11|22|5|2
Fideos instantáneos cocidos|g|200|190|5|27|7|1
Quinua cruda|g|50|368|14|64|6|7
Kiwicha cruda|g|50|371|14|65|7|7
Cañihua cruda|g|50|345|14|64|4|10
Trigo mote cocido|g|100|120|3.5|25|0.6|3
Cebada perlada cocida|g|100|123|2.3|28|0.4|3.8
Cuscús cocido|g|100|112|3.8|23|0.2|1.4
Maíz choclo desgranado cocido|g|100|96|3.4|21|1.5|2.4
Cancha serrana (maíz tostado)|g|30|380|8|70|7|10
Mote de maíz cocido|g|100|120|3|25|1|3
Palomitas de maíz (sin mantequilla)|g|30|387|13|78|4.5|15
Papa amarilla cocida|g|150|90|2|20|0.2|1.8
Papa blanca cocida|g|150|87|1.9|20|0.1|1.8
Papa huayro cocida|g|150|90|2|20|0.2|2
Papa al horno con piel|g|150|93|2.5|21|0.1|2.2
Papa sancochada con piel|g|150|87|2|20|0.1|1.8
Puré de papa|g|150|88|1.9|15|2.5|1.4
Chuño cocido|g|100|110|2|26|0.2|2
Papa seca cocida|g|100|120|2.5|27|0.3|3
Camote amarillo cocido|g|150|90|2|21|0.1|3
Camote frito|g|100|200|2|31|8|4
Yuca frita|g|100|250|1.5|40|10|2.5
Olluco cocido|g|100|62|1.5|14|0.1|1
Oca cocida|g|100|60|1|14|0.4|1
Plátano verde frito (tostones)|g|100|230|1.5|36|10|3
Plátano de la isla cocido|g|100|122|1.3|32|0.4|2.3
Plátano frito maduro|g|100|180|1.2|33|5|2
Tapioca cocida|g|100|160|0.2|38|0|0.9
Yuca sancochada|g|150|150|1.4|36|0.3|1.8
# ---------------- LEGUMBRES ----------------
Frejoles canarios cocidos|g|150|120|8|22|0.5|7
Frijoles pintos cocidos|g|150|143|9|26|0.7|9
Frijoles rojos cocidos|g|150|127|8.7|22|0.5|7.4
Pallares cocidos|g|150|115|7.8|21|0.4|7
Habas cocidas|g|100|110|7.6|19|0.4|5.4
Habas fritas (secas)|g|30|420|25|50|13|16
Arvejas cocidas|g|100|84|5.4|15|0.2|5.5
Soya cocida|g|100|173|17|10|9|6
Tarwi cocido|g|100|120|11|11|3|5
Lentejas crudas|g|60|352|25|60|1|11
Garbanzos crudos|g|60|378|20|63|6|12
Hummus|g|50|166|8|14|9.6|6
Menestra de lentejas (guisada)|g|200|110|6.5|16|2.5|4.5
Menestra de frejoles (guisada)|g|200|115|6|17|2.5|5
Tempeh|g|100|192|20|8|11|0
Seitán|g|100|143|25|4|2|0.5
Proteína de soya texturizada|g|30|330|50|30|1|17
Edamame cocido|g|100|121|12|9|5|5
# ---------------- VERDURAS ----------------
Acelga cocida|g|100|20|1.9|4.1|0.1|2.1
Ají amarillo fresco|g|20|40|1.9|9|0.4|1.5
Ají limo|g|10|40|2|9|0.4|1.5
Apio|g|50|16|0.7|3|0.2|1.6
Berenjena cocida|g|100|35|0.8|8.7|0.2|2.5
Betarraga (remolacha) cocida|g|100|44|1.7|10|0.2|2
Brócoli crudo|g|100|34|2.8|7|0.4|2.6
Col (repollo) cruda|g|100|25|1.3|5.8|0.1|2.5
Col morada|g|100|31|1.4|7.4|0.2|2.1
Coliflor cocida|g|100|23|1.8|4.1|0.5|2.3
Culantro|g|10|23|2.1|3.7|0.5|2.8
Espárragos cocidos|g|100|22|2.4|4.1|0.2|2
Espinaca cocida con aceite|g|100|50|3|3.8|3|2
Haba verde fresca|g|100|88|7.9|18|0.7|7.5
Hongos / champiñones|g|100|22|3.1|3.3|0.3|1
Lechuga americana|g|50|14|0.9|2.9|0.1|1.2
Lechuga romana|g|50|17|1.2|3.3|0.3|2.1
Nabo cocido|g|100|22|0.7|5|0.1|2
Pepinillo|g|100|15|0.7|3.6|0.1|0.5
Pepino|g|100|15|0.7|3.6|0.1|0.5
Pimiento rojo|g|100|31|1|6|0.3|2.1
Pimiento verde|g|100|20|0.9|4.6|0.2|1.7
Poro (puerro)|g|50|31|1.8|7.3|0.3|1.8
Rabanito|g|50|16|0.7|3.4|0.1|1.6
Rocoto fresco|g|20|40|1|9|0.4|1.5
Tomate cherry|g|100|18|0.9|3.9|0.2|1.2
Vainitas cocidas|g|100|35|1.9|8|0.3|3.2
Zapallo cocido|g|100|26|1|6.5|0.1|0.5
Zapallo italiano (zucchini) cocido|g|100|16|1.2|3.1|0.3|1
Zapallo macre|g|100|35|1|8|0.1|2
Ajo|g|5|149|6.4|33|0.5|2.1
Cebolla china|g|20|32|1.8|7.3|0.2|2.6
Cebolla morada|g|50|40|1.1|9.3|0.1|1.7
Camote asado|g|100|90|2|21|0.1|3.3
Alcachofa cocida|g|100|53|2.9|12|0.4|5.4
Palta Hass|g|100|160|2|9|15|6.7
Aceituna negra|g|20|115|0.8|6|11|3.2
Aceituna verde|g|20|145|1|4|15|3.3
Sopa de verduras|ml|250|35|1.5|6|0.7|1.5
Ensalada rusa|g|150|120|2|10|8|2
Ensalada de tomate y cebolla|g|150|35|1|6|1|1.5
# ---------------- FRUTAS ----------------
Aguaymanto|g|100|53|1.9|11|0.7|4.9
Camu camu|g|100|25|0.5|5.9|0.3|0.5
Chirimoya|g|150|75|1.6|18|0.7|3
Ciruela|u|1|30|0.5|7.5|0.2|0.9
Coco rallado seco|g|20|660|7|24|65|16
Durazno|u|1|59|1.4|14|0.4|2.3
Fresa|g|100|32|0.7|7.7|0.3|2
Granadilla|u|1|40|1|9|0.3|4
Guanábana|g|100|66|1|17|0.3|3.3
Guayaba|g|100|68|2.6|14|1|5.4
Higo|u|1|37|0.4|10|0.2|1.4
Kiwi|u|1|42|0.8|10|0.4|2.1
Limón (jugo)|ml|30|22|0.4|6.9|0.2|0.3
Lúcuma|g|100|99|1.5|25|0.5|2.3
Mandarina|u|1|47|0.7|12|0.3|1.6
Maracuyá|g|100|97|2.2|23|0.7|10
Melón|g|150|34|0.8|8.2|0.2|0.9
Membrillo|g|100|57|0.4|15|0.1|1.9
Mamey|g|100|51|0.5|12.5|0.5|1.5
Pacae|g|100|60|1|15|0.2|1
Pera|u|1|101|0.6|27|0.2|5.5
Piña|g|150|50|0.5|13|0.1|1.4
Pomelo|u|1|52|1|13|0.2|2
Sandía|g|200|30|0.6|7.6|0.2|0.4
Tuna|g|100|41|0.7|9.6|0.5|3.6
Tumbo|g|100|45|1|10|0.3|3
Uvas|g|100|69|0.7|18|0.2|0.9
Uvas pasas|g|30|299|3.1|79|0.5|3.7
Dátiles|g|30|282|2.5|75|0.4|8
Pasas de uva|g|30|299|3.1|79|0.5|3.7
Plátano de seda|u|1|105|1.3|27|0.4|3.1
Plátano bellaco (banano maduro)|u|1|105|1.3|27|0.4|3.1
Ciruelas pasas|g|30|240|2.2|64|0.4|7
Frutos rojos mixtos|g|100|50|1|12|0.4|3.5
Jugo de naranja natural|ml|250|45|0.7|10|0.2|0.2
Jugo de papaya|ml|250|40|0.5|10|0.1|0.5
Jugo de piña|ml|250|50|0.4|13|0.1|0.2
Jugo de maracuyá|ml|250|53|0.7|13|0.1|0.5
Ensalada de frutas|g|200|50|0.6|13|0.2|1.5
Mermelada|g|20|250|0.4|65|0.1|1
Manjar blanco (dulce de leche)|g|20|315|6.8|55|7.5|0
# ---------------- FRUTOS SECOS Y SEMILLAS ----------------
Anacardos (castañas de cajú)|g|30|553|18|30|44|3.3
Pistachos|g|30|560|20|28|45|10
Avellanas|g|30|628|15|17|61|10
Pecanas|g|30|691|9|14|72|10
Castaña del Brasil|g|30|659|14|12|67|7.5
Pepitas de zapallo|g|30|559|30|11|49|6
Semillas de girasol|g|30|584|21|20|51|9
Semillas de ajonjolí (sésamo)|g|10|573|18|23|50|12
Semillas de linaza|g|15|534|18|29|42|27
Mantequilla de almendra|g|20|614|21|19|56|10
Mantequilla de maní natural|g|20|588|25|20|50|6
Cacao en polvo sin azúcar|g|10|228|20|58|14|33
Coco fresco|g|50|354|3.3|15|33|9
Mix de frutos secos|g|30|607|17|21|54|7
# ---------------- ACEITES, SALSAS Y CONDIMENTOS ----------------
Aceite de coco|ml|10|862|0|0|100|0
Aceite de girasol|ml|10|884|0|0|100|0
Aceite en spray|ml|2|884|0|0|100|0
Mayonesa|g|15|680|1|0.6|75|0
Mayonesa light|g|15|290|0.5|8|28|0
Ketchup|g|15|112|1.2|27|0.1|0.3
Mostaza|g|10|66|4|6|3.3|3
Salsa de soya (sillao)|ml|10|53|8|5|0.1|0.8
Salsa golf|g|15|350|1|20|30|0
Salsa criolla|g|50|35|1|7|0.2|1.5
Salsa huancaína|g|50|190|4|6|16|0.5
Ají de huacatay (salsa)|g|20|120|1|3|12|1
Crema de ají amarillo|g|20|150|1|5|14|1
Chimichurri|g|15|280|1|5|28|1
Vinagre|ml|15|18|0|0.6|0|0
Sal|g|1|0|0|0|0|0
Pasta de ají amarillo|g|20|90|2|12|3|3
Pasta de tomate|g|20|82|4.3|19|0.5|4
Salsa de tomate casera|g|100|50|1.5|8|1.5|2
Caldo de pollo|ml|250|10|1|0.5|0.3|0
Edulcorante (stevia)|g|1|0|0|0|0|0
Panela / chancaca|g|10|383|0.4|98|0.1|0
Azúcar rubia|g|5|387|0|100|0|0
Jarabe de maple|g|15|260|0|67|0.1|0
# ---------------- BEBIDAS ----------------
Chicha morada|ml|250|35|0.1|9|0|0.2
Emoliente|ml|250|25|0.2|6|0|0.3
Maca líquida (bebida)|ml|250|60|1|12|1|1
Refresco de maracuyá con azúcar|ml|250|50|0.2|12|0|0
Limonada con azúcar|ml|250|40|0.1|10|0|0
Café con leche|ml|250|35|1.8|3.5|1.5|0
Café americano|ml|250|2|0.3|0|0|0
Capuchino|ml|250|45|2.5|4|2.3|0
Té negro sin azúcar|ml|250|1|0|0.3|0|0
Té con azúcar (1 cucharadita)|ml|250|20|0|5|0|0
Mate de coca / hierbas|ml|250|1|0|0.2|0|0
Chocolate caliente con leche|ml|250|85|3|13|2.5|0.5
Gaseosa cola|ml|355|42|0|10.6|0|0
Gaseosa light / zero|ml|355|0.3|0|0|0|0
Bebida energizante|ml|250|45|0|11|0|0
Bebida isotónica (powerade)|ml|500|26|0|6.5|0|0
Agua de coco|ml|250|19|0.7|3.7|0.2|1.1
Cerveza light|ml|330|29|0.3|1.6|0|0
Vino tinto|ml|150|85|0.1|2.6|0|0
Pisco|ml|40|231|0|0|0|0
Ron|ml|40|231|0|0|0|0
Whisky|ml|40|250|0|0|0|0
Pisco sour|ml|120|180|0.5|12|0|0
Chilcano de pisco|ml|250|120|0|8|0|0
Smoothie de frutas|ml|300|60|1|14|0.4|1.5
Licuado de plátano con leche|ml|300|80|3|14|1.5|1
Avena (bebida peruana con leche)|ml|250|70|2.5|12|1.5|0.8
Quaker (bebida de avena)|ml|250|55|1.5|10|1|0.5
# ---------------- SNACKS, DULCES Y COMIDA RÁPIDA ----------------
Chocolate con leche|g|30|535|7.7|59|30|3.4
Chocolate blanco|g|30|539|5.9|59|32|0.2
Bombones|g|30|500|5|60|26|1.5
Caramelos duros|g|10|394|0|98|0.2|0
Chicle sin azúcar|u|1|5|0|2|0|0
Gomitas|g|30|343|6.9|77|0.1|0
Alfajor|u|1|130|1.5|20|5|0.5
Barra de cereal|u|1|110|2|20|3|1.5
Barra de proteína|u|1|200|20|20|7|3
Papas fritas de bolsa|g|30|536|7|53|35|4.4
Doritos / nachos|g|30|500|7|60|25|3
Chifles (plátano frito)|g|30|519|2.3|58|34|4
Canchita con sal|g|30|387|13|78|4.5|15
Camote chips|g|30|520|3|55|33|4
Helado de agua (paleta)|u|1|60|0|15|0|0
Keke (bizcocho)|g|60|370|5|52|16|1
Torta de chocolate|g|80|370|5|50|17|2
Donut|u|1|250|3|30|13|1
Churros|g|50|400|5|45|22|1.5
Mazamorra morada|g|200|75|0.5|18|0.1|1
Arroz zambito|g|150|130|2.5|26|2|0.4
Picarones (3 unidades)|g|100|290|4|40|13|2
Suspiro limeño|g|100|290|5|48|9|0
Turrón de doña Pepa|g|50|380|3|70|10|0.5
Gelatina|g|100|62|1.2|14|0|0
Flan|g|100|140|4|21|4.5|0
Pizza de queso (porción)|u|1|285|12|36|10|2.5
Pizza de pepperoni (porción)|u|1|300|13|34|13|2
Hamburguesa con queso|u|1|303|15|30|13|1.5
Hamburguesa doble|u|1|540|30|40|29|2
Papas fritas (porción mediana)|g|117|312|3.4|41|15|3.8
Sándwich de pollo|u|1|350|20|35|14|2
Sándwich de jamón y queso|u|1|320|17|30|14|2
Sándwich mixto|u|1|330|16|34|14|2
Taco de carne|u|1|210|9|20|10|2
Burrito|u|1|390|16|50|14|5
Sushi roll (8 piezas)|g|200|250|9|45|3|2
Wantán frito|u|1|50|2|6|2|0.3
Arroz chaufa de pollo|g|300|175|8|25|5|1
Pollo broaster (presa)|g|150|290|22|12|17|0.5
Salchipapa|g|300|290|9|28|16|2
# ---------------- PLATOS PERUANOS ----------------
Arroz con pollo|g|350|155|9|20|4.5|1.5
Seco de res con frejoles|g|350|160|10|17|6|3
Seco de cordero|g|300|170|12|10|9|2
Tacu tacu|g|250|190|7|28|6|4
Papa a la huancaína|g|250|150|4|15|8|2
Papa rellena|u|1|260|10|28|12|2.5
Causa de pollo|g|200|180|9|23|6|2
Causa rellena de atún|g|200|190|9|23|7|2
Anticuchos de res (3 palitos)|g|120|190|20|4|10|0
Pachamanca (porción)|g|400|165|14|15|5|3
Cau cau de mondongo|g|300|120|11|8|5|1.5
Sopa a la minuta|ml|350|80|4|11|2.5|1
Caldo de gallina|ml|400|75|7|7|2|0.5
Chupe de camarones|ml|400|100|7|8|4|1
Chupe de pescado|ml|400|90|8|8|3|1
Sudado de pescado|g|300|90|11|5|3|1
Arroz con mariscos|g|350|160|9|23|4|1
Tallarines con pollo|g|350|150|9|20|4|1.5
Pollo a la brasa con papas y ensalada|g|400|200|17|14|9|2
Juane de gallina|u|1|420|20|50|14|3
Rocoto relleno|u|1|290|13|18|18|2.5
Escabeche de pescado|g|250|120|10|6|6|1
Carapulcra|g|250|200|8|20|10|3
Olluquito con charqui|g|250|110|6|16|3|2.5
Ceviche mixto|g|250|105|16|6|2|0.8
Tiradito de pescado|g|150|95|17|3|1.5|0.2
Leche de tigre|ml|100|40|5|3|0.5|0
Chicharrón de pescado|g|150|240|17|10|14|0.5
Chicharrón de calamar|g|150|210|14|14|11|0.5
Jalea mixta|g|300|240|18|17|11|1.5
Lomo saltado con papas y arroz|g|450|165|10|22|5|2
Arroz con pato|g|350|170|9|21|6|1.5
Adobo de chancho|g|300|180|14|8|10|1
Estofado de pollo|g|300|140|11|10|6|2
Milanesa de pollo|g|150|240|21|14|11|0.5
Bistec a lo pobre|g|450|195|11|18|9|2
Tallarín saltado de carne|g|350|170|10|22|5|2
Sopa criolla|ml|400|90|5|10|3|1
Mondongo|g|300|100|9|9|3|1.5
Butifarra (sándwich)|u|1|400|20|36|19|2
Pan con pollo (sándwich peruano)|u|1|380|17|36|18|2
Tamal criollo|u|1|320|11|36|15|2.5
Humitas saladas|u|1|190|5|28|7|2
Arepa|u|1|230|5|35|8|3
Empanada de carne al horno|u|1|260|9|27|13|1.5
Empanada de pollo|u|1|250|10|26|12|1.5
Ají de gallina con arroz y papa|g|400|170|10|20|6|2
Frejol colado con seco|g|300|150|8|20|4|4
Seco de pollo|g|300|155|11|13|6|2
Arroz tapado|g|350|180|9|24|6|1.5
Cabrito con frejoles|g|300|190|15|14|9|3
# ---------------- SUPLEMENTOS Y DEPORTE ----------------
Proteína vegetal en polvo|g|30|390|75|8|6|3
Caseína en polvo|g|30|370|78|8|2|0
Gainer (mass gainer)|g|100|380|20|70|3|2
Pre-entreno (promedio)|g|10|20|0|4|0|0
Glutamina|g|5|0|0|0|0|0
Omega 3 (cápsula)|u|1|10|0|0|1|0
Multivitamínico|u|1|0|0|0|0|0
Colágeno hidrolizado|g|10|360|90|0|0|0
Gel energético|u|1|100|0|25|0|0
Electrolitos en polvo|g|5|10|0|2|0|0
Proteína en barra (chocolate)|u|1|210|20|22|7|3
Batido de proteína listo (botella)|ml|330|160|30|6|3|1
`;
