// creating the sprite class
class Sprite {
    constructor({ position, imageSrc , scale = 1,framesMax = 1,offset = {x:0 , y:0 }}) {
        this.position = position;
        this.image = new Image();
        this.image.src = imageSrc;
        this.scale = scale;
        this.framesMax = framesMax;
        this.framesCurrrent = 0;
        this.framesHold = 15;
        this.framesElapsed = 0;
        this.offset= offset;
    }

    draw() {
        c.drawImage(this.image,
             this.framesCurrrent * (this.image.width/this.framesMax ),
             0,
             this.image.width/this.framesMax,
             this.image.height,
             this.position.x - this.offset.x, 
             this.position.y - this.offset.y,
             (this.image.width /this.framesMax)* this.scale,
             this.image.height * this.scale);
    }
    animateFrames(){
        this.framesElapsed++
        if(this.framesElapsed % this.framesHold === 0 ){
        if(this.framesCurrrent < this.framesMax - 1){
            this.framesCurrrent++;

        }
        else{
            this.framesCurrrent=0;
        }}
    }
    update() {
        this.draw();
        this.animateFrames();
    }
}
   
    
    
    
        class Fighter extends Sprite{
    
                constructor({position,velocity,color,imageSrc , scale = 1,framesMax = 1,offset = {x:0 , y:0 },sprites}){
                    
                    super({
                        position,
                        imageSrc,
                        scale,
                        framesMax,
                        offset
    
    
                    })
                



                this.velocity = velocity
                this.height = 150 ;
                this.width = 50;
                this.lastKey
              this.attackBox = {
                    position : {
                        x:this.position.x , 
                        y:this.position.y
                    },
                    width : 100,
                    height : 100,
                   
                    
                    
                }
                
                this.color=color;
                this.health=100;
                this.framesCurrrent = 0;
                this.framesHold = 15;
                this.framesElapsed = 0;
                this.sprites=sprites;


                for (const sprite in this.sprites){
                    sprites[sprite].image = new Image()
                    sprites[sprite].image.src =sprites[sprite].imageSrc
                }
                
              //  this.isattacking;
                                                }
               
                
                
                update(){
                    this.draw()
                    this.animateFrames();
                    this.attackBox.position.x=this.position.x ;
                    this.attackBox.position.y = this.position.y;
            
            
                    this.position.x += this.velocity.x ;
                    this.position.y += this.velocity.y;
                   
                    if(this.position.y + this.height + this.velocity.y >= canvas.height){
                        this.velocity.y=0;
                    }
                    else{
                        this.velocity.y += gravity
                    }
                }
                attack(){
                    
                    this.switchSprites('punch');
                    this.isattacking = true
                    setTimeout(() => {
                        this.isattacking = false 
                    }, 100)
                }


                takeHit(){
                    this.switchSprites('hurt')
                    this.health -=5;
                }

                switchSprites(sprite){
                    if(this.image===this.sprites.punch.image && this.framesCurrrent < this.sprites.punch.framesMax -1 ) return 
                    if(this.image===this.sprites.hurt.image && this.framesCurrrent < this.sprites.hurt.framesMax -1 ) return 
                   
                   
                    switch(sprite){
                        
                        case  'walk':
                            if(this.image!==this.sprites.walk.image)  {                          
                            this.image=this.sprites.walk.image
                            this.framesMax= this.sprites.walk.framesMax;
                            this.framesCurrrent=0;
                            }
                            break
                        
                        case 'idle' :
                            if(this.image!==this.sprites.idle.image)   {                         
                                this.image=this.sprites.idle.image
                                this.framesMax=this.sprites.idle.framesMax; 
                                this.framesCurrrent=0;             
                            }
                            
                            break
                        
                        case 'jump' :
                            
                         {   if(this.image!==this.sprites.jump.image)  {                    
                            this.image=this.sprites.jump.image
                            this.framesMax=this.sprites.jump.framesMax;
                            this.framesCurrrent=0;
                         }

                        }
                            break
                        case 'punch' :
                            if(this.image!==this.sprites.punch.image)   {                         
                                    this.image=this.sprites.punch.image
                                    this.framesMax=this.sprites.punch.framesMax; 
                                    this.framesCurrrent=0;             
                                }
                                
                                break 
                        
                        case 'hurt' :
                            if(this.image!==this.sprites.hurt.image)   {                         
                                    this.image=this.sprites.hurt.image
                                    this.framesMax=this.sprites.hurt.framesMax; 
                                    this.framesCurrrent=0;             
                                }
                                
                                break 
                        }
                    }
                }
             
                          
            
            