// rho kg/m³, E GPa, ys/uts MPa, H scale as noted, mp °C (solidus), k W/mK,
// cp J/kgK, sigma MS/m, alpha µm/mK, latent kJ/kg. null = no distinct transition.
const ref='https://www.makeitfrom.com/material-properties/', steels='https://www.makeitfrom.com/compare/Cold-Drawn-1018-Carbon-Steel/Hot-Rolled-1045-Carbon-Steel'
const materials=[
 ['軟鋼 1018',7870,190,400,480,140,'HB',1420,51.9,486,6.3,12,250,0x94a4b3,[steels,'https://www.mwcomponents.com/uploads/Resource-Center/Elgin-Material-Sheets/Carbon-Steel-Grade-1018-Data-Sheet_Elgin.pdf']],
 ['炭素鋼 1045',7850,190,330,620,180,'HB',1420,49.8,486,6.2,12,250,0x77889a,[steels,'https://www.azom.com/article.aspx?ArticleID=6130','https://xmake.com/materials/cnc-metal/carbon-steel/carbon-steel-1045/']],
 ['ステンレス 304',8000,200,230,580,170,'HB',1400,16.2,500,1.39,17.2,290,0xb9c8d2,[ref+'Annealed-304-Stainless-Steel','https://matweb.com/search/DataSheet.aspx?MatGUID=edb229c36fc849628289705c796c4d89']],
 ['アルミ 6061-T6',2700,69,270,310,93,'HB',582,170,900,25,23.6,400,0xc4d0d6,[ref+'6061-T6-Aluminum','https://asm.matweb.com/search/SpecificMaterial.asp?bassnum=MA6061T6']],
 ['銅 C11000',8960,120,69,220,40,'HRF',1083,390,390,58,17,210,0xd97c52,[ref+'Annealed-OS050-C11000-Copper',ref+'1-8-Hard-H00-C11000-Copper']],
 ['真鍮 C26000',8200,110,140,350,54,'HRF*',920,120,390,16.24,20,170,0xe4b45e,[ref+'Annealed-OS025-C26000-Brass','https://www.matweb.com/search/DataSheet.aspx?MatGUID=aeac472e2ef04f12bddb09ea8fab8379']],
 ['木材 オーク',700,12,null,80,1290,'lbf',null,.17,1600,0,6,null,0xbf8152,['https://www.makeitfrom.com/compare/Acrylonitrile-Butadiene-Styrene-ABS/Hardwood','https://www.wood-database.com/red-oak/','https://www.ippc.int/static/media/files/publications/en/2013/06/05/1367336207_TPFQ_2013_Jun_36_Simpson%26TenWold.pdf']],
 ['樹脂 ABS',1050,2.3,40,45,103,'HRR',null,.17,1400,0,90,null,0xe87136,[ref+'Acrylonitrile-Butadiene-Styrene-ABS','https://midlandplastics.com/download_file/force/92/199','https://portal.powertec.com.au/technical-library/manufacturing/materials/abs-plastic']],
 ['天然ゴム NR',1000,.003,null,19,60,'Shore A',null,.14,1550,0,null,null,0x38434a,[ref+'Isoprene-Natural-Rubber-IR-NR','https://matmake.com/materials-data/natural-rubber-properties.html','https://www.redwoodplastics.com/wp-content/uploads/2021/01/Redwood-Bridge-Pad-2021-w.pdf']]
].map(([name,rho,E,ys,uts,H,scale,mp,k,cp,sigma,alpha,latent,color,sources])=>({name,rho,E,ys,uts,H,scale,mp,k,cp,sigma,alpha,latent,color,sources}))
