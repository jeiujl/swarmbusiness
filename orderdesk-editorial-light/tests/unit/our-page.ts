/** Page one of a quote of ours as it comes back: the PDF is read in columns, under the row that names the file. */
export const ourPage = (id: string): string => `[Attached: ${id} Dorsey Mechanical.pdf]
Pecatonica Supply Co.                    Quote ${id}
Electrical, HVAC and industrial parts    January 12, 2027
1180 Foundry Street, Rockford, IL 61104  Good through February 11, 2027
815-555-0140 quotes@pecatonicasupply.example

Quote for              Ship to              Your contact
Dorsey Mechanical      Dorsey Mechanical    Renee Kowalczyk
2214 Kilburn Avenue    2214 Kilburn Avenue  Rockford branch
Rockford, IL 61101     Rockford, IL 61101   815-555-0140
Attention Mike Dorsey                       quotes@pecatonicasupply.example

Your PO  Needed by   Terms   Ship via
4471     Mon, Jan 18  Net 30  Our truck

   Item                                             Availability        Qty Unit  Price  Extended
1  QO120 Square D                                   In stock, Rockford  10 EA     8.28   82.80
   BREAKER 1P 20A 120/240V 10KAIC PLUG-ON QO
2  HOM250 Square D                                  In stock, Rockford  2 EA      12.79  25.58
   BREAKER 2P 50A 120/240V 10KAIC PLUG-ON HOMELINE

To order, reply with a go-ahead, call 815-555-0140 and ask for Renee,  Subtotal            $108.38
or sign below and send this page back.                                 Freight, our truck  $35.00
Prices are good through February 11, 2027 for the quantities shown.    Total               $143.38

Accepted by  PO number  Date
             4471

Pecatonica Supply Co.  Quote ${id}, page 1 of 1`;
