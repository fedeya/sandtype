import bridge from '../src/blood.cjs'

export const GOAL = bridge.wasm.st_goal()
const causes = ['', '',
  'You slipped on the same foot too many times. Alternate feet.',
  'You moved while the worm was passing. Wait for it to leave.',
  'You ran across the sand. Wait longer between steps.',
  'The worm recognized your rhythm. Vary the time between steps.'
]

// Crossing and Foot layouts live in blood/crossing.blood. Only the newest
// foot changes after landing. Keep its identity for one-shot audio events.
export class Crossing {
  #state = bridge.state(bridge.wasm.st_cross_size(), 63)
  #v = this.#state.values
  constructor(){ this.reset() }
  reset(){
    const {engine,ptr}=this.#state
    engine.st_cross_start(ptr)
    this.strikes=[]
    this.passed=false
  }
  get time(){return this.#v[0]}
  get heat(){return this.#v[1]}
  get distance(){return this.#v[2]}
  get steps(){return this.#v[3]}
  get crossing(){return this.#v[4]<0?null:this.#v[4]}
  set crossing(ms){this.#v[4]=ms??-1}
  get held(){return this.#v[5]?this.strikes[0]:null}
  get outcome(){return this.#v[6]===0?null:this.#v[6]===1?'safe':'caught'}
  get cause(){return causes[this.#v[6]]}
  get intervals(){return Array.from(this.#v.subarray(8,11)).filter(gap=>gap>=0)}
  get sweep(){return this.#state.engine.st_sweep(this.#state.ptr)}
  get passing(){return this.#state.engine.st_passing(this.#state.ptr)}
  get danger(){return this.#state.engine.st_cross_danger(this.#state.ptr)}
  get reaction(){return bridge.reactions[this.#state.engine.st_cross_reaction(this.#state.ptr)]}

  down(side){
    const {engine,ptr,values:v}=this.#state
    if(!engine.st_down(ptr,side))return
    const mark={start:v[11],side:v[12],origin:v[13],length:v[14],
      drag:v[15],slip:!!v[16],quick:v[17],rest:v[18]}
    this.strikes.unshift(mark)
    this.strikes.length=v[7]
    return mark
  }
  up(side=this.#v[5]){this.#state.engine.st_up(this.#state.ptr,side)}
  tick(ms){
    this.#state.engine.st_cross_tick(this.#state.ptr,ms)
    if(this.strikes.length)this.strikes[0].drag=this.#v[15]
  }
  project(w,h,{down,lean,step,horizon}){
    const {engine,ptr,output,result}=this.#state
    engine.st_cross_project(ptr,output,result.length,w,h,down,lean,step,horizon)
    return result
  }
}
